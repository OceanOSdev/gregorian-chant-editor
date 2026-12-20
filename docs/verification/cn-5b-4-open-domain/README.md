# CN-5B-4: open domain behind the switch, and the relaxed deletion

Milestone CN-5B-4 of the
[CN-5B plan](../../plans/cn-5b-open-ended-note-groups.md#cn-5b-4-open-domain-behind-the-switch-the-deletion-change),
under [ADR 0031](../../adrs/0031-open-ended-note-groups-as-neumatic-elements.md)
and the [CN-5A design](../../research/cn-5a/design.md).

**Revisions.** Base: `master` at `cf2aa10d032e9152d7e42034dfa8f8bb56aff3f0`
(PR #200 merged). The production code is final at
`059150c88f7be0dfec44bf794852df5d68178088`. Later commits change tests,
the verification tool and documents only. The PR head is reported in
PR #201, since a commit cannot name itself.

**Review structure.** The preliminary owner review of PR #201 asked for
five pieces of evidence:

- gate G-B (section 1);
- the enabled-versus-disabled differential (section 4);
- disabled-state ingress (section 5);
- activation test isolation (section 6);
- final-head verification (section 3 and the PR).

Section 7 records the owner's decisions on the three reported
deviations.

## 1. Gate G-B: the relaxed deletion, case by case

ADR 0031 decision 5 (amending ADR 0022) removes one rejection: deleting a
note may now turn a directional figure into a repeated-note one. Owner
decision O3 ships it in this milestone, unconditionally, with the switch
off. In the current vocabulary the only deletion it affects is the middle
note of a Torculus or Porrectus whose outer notes are equal. The survivors
are a Bistropha. Every other invariant still applies, so the deletion
succeeds exactly when that Bistropha is valid. A Bistropha allows no form
and no mora, and a Torculus or Porrectus has no form. The deletion
therefore still fails, unchanged, when the surviving final note has a mora.

### Outcome digest (`deletion-normalization.test.ts`)

The CN-3a.1 deletion digest pins one line per case: 143,909 cases over 22
source variants. The lines were dumped at `cf2aa10` and on this branch
(`OUTCOME_LINES=all`) and compared:

- 810 lines differ, and all 143,099 others are byte-identical.
- All 810 lie in exactly two source variants: 405 in `torculus/3` and 405
  in `porrectus/3`.
- Each one is the deletion of the middle note (`n1`) of a group whose
  outer notes are equal. Each moved from `unchanged` to `normalized`, and
  the result is a Bistropha with the group ID `g` and the survivors `n0`
  and `n2`. Their note objects are identical, field by field, to the
  source's.
- None of the 810 has a mora. The 1,620 equal-outer middle deletions that
  are still `unchanged` all have a mora on the final note.

Every changed line is listed in
[`deletion-changes.generated.txt`](deletion-changes.generated.txt). Three
digest entries change; the 19 other variants keep their digests.

| Entry         | Counts before                                     | Counts after                                      |
| ------------- | ------------------------------------------------- | ------------------------------------------------- |
| `porrectus/3` | unchanged 4,176, normalized 7,668                 | unchanged 3,771, normalized 8,073                 |
| `torculus/3`  | unchanged 4,176, normalized 7,668                 | unchanged 3,771, normalized 8,073                 |
| `total`       | unchanged 38,570, removed 138, normalized 105,201 | unchanged 37,760, removed 138, normalized 106,011 |

The exact digests, before (`cf2aa10`) and after:

```text
porrectus/3  b71f77593c9cefb3ec74c19bab9459181231d0f37e6faca6e475fcd7514b28f7
          -> e50f5ed5e0fff110886129861dc6bf7742d7f07183c2eda77dbfe496960ffad3
torculus/3   87182a8416b2254316c9adb211c97990a64062beeadd137040448401fa3f6efc
          -> 5e2025cc05a026d0a8aea906911ae99095f815ed01100d16b625b0f90a8efd32
total        f57052a96d00b26341e9431933ad29b1ab14cebdc38097821d8922c48a0ded1e
          -> 8b2b7a94e8400e48219fcc87a2b3dd80da90c2fa16e9aeceeeb9dd00f0d6fff9
```

### Classification of the 810 (`scripts/verification/deletion-outcome-diff.mjs`)

The tool dumps every outcome line at two committed revisions, in
disposable worktrees, and checks every difference against decision 5.
Its full output, for `cf2aa10` against `e51e888`, is
[`deletion-classification.generated.txt`](deletion-classification.generated.txt).
It found the following:

- **No other line differs.** All 143,909 lines were compared: 143,099
  are identical and 810 are authorized changes. None is unexplained.
- **Every change is authorized.** Each one was refused (`unchanged`) at
  the base. It is the deletion of the middle note of a Torculus or
  Porrectus with equal outer notes. It now gives a group under the same
  ID, with only `id` and the derived `kind` `bistropha`. That group holds
  exactly the first and final notes, in order, with each note's text
  identical, field for field, to the source: ID, staff position and
  every authored mark.
- **By kind:** 405 Torculus and 405 Porrectus.
- **By pitches:** the 42 equal-outer pitch pairs of the plain pitch
  window, once each, and the 12 decorated pairs of the inventory, 64
  times each (42 + 12 × 64 = 810).
- **By marks:** each decorated pair takes every subset of the horizontal
  and vertical episema on each of the three notes (4 × 4 × 4 = 64), with
  no mora. The undecorated pattern appears 54 times: the 42 plain pairs
  and the 12 decorated ones.
- **The rest are still refused, as decision 5 requires.** 1,620
  equal-outer middle deletions are still `unchanged`, and every one has
  a mora on its final note.

To reproduce, check out each revision and run:

```sh
OUTCOME_LINES=all npx vitest run src/editor/domain/deletion-normalization.test.ts \
  -t "pins one digest" --reporter=verbose | grep -E '^[0-9]+\|' > lines.txt
```

Then diff the two files.

### Named assertions

Every other test that changed for this decision is listed below. No other
existing assertion changed in this commit. The table gives the case, the
previous outcome, the new one, and why decision 5 authorizes the change.

| Test                                                                                                                                          | Previous                                                                                     | New                                                                                                                                                   |
| --------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `domain/deletion-normalization.test.ts`, transitions                                                                                          | 42 recorded transitions                                                                      | 44: `torculus/3 -> bistropha/2` and `porrectus/3 -> bistropha/2` added                                                                                |
| `domain/deletion-normalization.test.ts`, named cases “equal-outer Torculus/Porrectus middle deletion rejects”                                 | `unchanged`                                                                                  | Bistropha, survivors `a`, `c`. Added beside them: episemata kept (Torculus), and a final mora still rejects (Torculus and Porrectus)                  |
| `domain/deletion-normalization.test.ts`, postcondition “a directional figure became a repeated-note one”                                      | Any reduction to equal survivors fails                                                       | Fails except for the middle note of a Torculus or Porrectus, leaving exactly two equal notes                                                          |
| `domain/neume.test.ts`, “returns the exact Torculus when equal outer notes are unrepresentable”                                               | Same group                                                                                   | “normalizes equal outer notes to a Bistropha”. Added: the same with a final mora returns the exact Torculus                                           |
| `domain/climacus-porrectus.test.ts`, “rejects deleting the middle of an equal-outer-pitch Porrectus”                                          | Same group                                                                                   | A Bistropha with the survivors                                                                                                                        |
| `commands/delete-note.test.ts`, “rejects equal-outer middle deletion without document or history changes”                                     | Same document; no history entry                                                              | A Bistropha with the same group ID and survivors, one history entry, and undo and redo exact. Added: a final mora still rejects with no history entry |
| `commands/climacus-porrectus.test.ts`, “rejects equal-outer-pitch Porrectus middle deletion without changing document, history, or selection” | Same document, history and selection                                                         | A Bistropha, undo exact, the deleted note's selection cleared and a survivor's kept. Added: a final mora still rejects with nothing changed           |
| `layout/scandicus-torculus-geometry.test.ts`, “retains equal-outer Torculus middle-deletion rejection and rejected pitch edits”               | Deletion rejected; pitch edit rejected                                                       | The deletion leaves a Bistropha, which lays out as one; the pitch edit is still rejected                                                              |
| `commands/structural-neume-contracts.test.ts`, inverse contract `deleteNote(insertNoteInNeume(d))`                                            | Restores `d` except X1: 84 cases (Torculus 49, Porrectus 35) where the deletion was rejected | Restores `d` with no exception. The same 84 cases are counted                                                                                         |
| `commands/structural-neume-contracts.test.ts`, “X1: a Bistropha middle insertion cannot be deleted back”                                      | Deletion back rejected                                                                       | The deletion back restores the Bistropha, note for note; undo is still exact                                                                          |
| `commands/structural-neume-accidentals.test.ts`, insert sweep “delete inverse except X1”                                                      | 132 X1 cases required a rejected deletion                                                    | The same 132 cases restore the input                                                                                                                  |

In each of these, X1 or the equal-outer rejection existed only because of
the policy that decision 5 removes, and the new outcome is the one that
decision states.

Not changed: `command-family-pins.test.ts` and
`command-supplemental-pins.test.ts`. The plan expected the deletion change
to appear there, but neither file runs note deletion, so neither pin moves.
The deletion pins live in `deletion-normalization.test.ts`, above.

### Exhaustive check (`commands/relaxed-deletion.test.ts`)

Every Torculus and Porrectus with equal outer notes over the CN-1b pitch
window (42 outer and middle pairs) is crossed with every combination of
mora, horizontal episema, vertical episema and form on each of its three
notes, keeping the 8,064 valid sources. In both switch states:

- 2,688 succeed: exactly those whose final note has no mora. Each gives a
  Bistropha with the group ID, the same two note objects in order and their
  marks, and undo restores the source exactly.
- 5,376 are rejected and return the exact document: exactly those with a
  final mora.
- The two states agree on every case.

The accidental guards still apply. A flat owned by a surviving outer B
stays, with the same owner and every effective pitch unchanged. A flat
owned by the deleted middle B is deleted with it, which is deliberate
deletion, and undo restores it. Every accepted result round-trips through
the v10 writer and reader.

### Accidentals, exhaustively (`relaxed-deletion.test.ts`)

The equal-outer Torculus or Porrectus is followed by a one-note B group
(`h0`). Every sign configuration is tried:

- a flat or a natural;
- owned by any of the four notes;
- placed by default or above any note;
- none, one or two such signs, with and without a final mora.

Both states agree on all 1,660 valid sources:

- **With a final mora (830): refused.** The document is returned
  unchanged.
- **Without one (830): accepted.** The Bistropha keeps the group ID and
  the identical survivors, and the neighbour group is untouched.
  - **Signs whose owner survives (952) are kept,** with the same ID, kind
    and owner. 140 of them were placed above the deleted note and return
    to default placement. That is the ADR 0021 reconciliation that every
    deletion applies; no other sign changes.
  - **Signs owned by the deleted note (276) are deleted with it.**
  - **Effective pitch:** every survivor's is unchanged, `h0`'s included,
    except in 10 sources. There, `h0` was governed by a sign owned by the
    deleted note, and now follows the next sign.
  - **Validity:** every result has valid accidentals and round-trips at
    v10.

No configuration bypasses an accidental rule. Each one that is valid
before the deletion stays valid after it.

## 2. The domain behind the switch

What changed (domain model,
[open groups](../../domain-model.md#open-groups-behind-the-activation-switch-cn-5b-4)):

- `GroupNotes` is a non-empty readonly array. The figure views and their
  per-kind tuples are unchanged. `groupOfFigure` still requires a figure of
  one to five notes.
- `validateGroup` returns a valid group with its figure, or with `null`
  for an unnamed group, or a rejection. `isValidGroup` is its yes or no.
  Named-figure validity is exactly as before.
- The switch is `openGroupsActive` in `src/editor/domain/open-groups.ts`,
  false. With it on, `technical-limit` comes first, above 255 notes. An
  unnamed group then allows both episemata on any note, a mora on the
  final note only, no form and no liquescence.
- Command call sites that tested `.figure` for validity ask
  `isValidGroup`. `mapGroupNotes` keeps an unnamed group unnamed. The
  structural commands and paste gain the `technical-limit` rejection.
- A group with no notes (only behind a cast) is `unsupported-contour` in
  both states, so it is never valid or mapped
  (`open-group-validity.test.ts`).

Only `neume.ts` imports the switch. `vite.config.ts`, `package.json` and
the Pages workflow do not name it, and no production module reads an
environment value (`open-groups.test.ts`). The built bundle contains no
test substitution. No file under `src/editor/persistence/` changed.

## 3. Verification gate results

Counts are asserted in the named tests. The final-head Playwright run and
the hosted checks are reported in PR #201.

| Gate item                            | Evidence                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Geometry baseline, against `3623ba7` | `node scripts/verification/geometry-baseline.mjs 3623ba7 HEAD`: 295,090 cases, IDENTICAL                                                                                                                                                                                                                                                                                                                                    |
| Geometry baseline, against `cf2aa10` | `node scripts/verification/geometry-baseline.mjs cf2aa10 HEAD`: 295,090 cases, IDENTICAL                                                                                                                                                                                                                                                                                                                                    |
| Layout equivalence                   | `node scripts/verification/layout-baseline.mjs <ref> HEAD`: 58 cases, IDENTICAL against both                                                                                                                                                                                                                                                                                                                                |
| Disabled-state command differential  | With the deletion rule still in place (`b7efc62`), all 3,394 base tests pass unchanged, every command family, supplemental, structural and deletion pin included. The only later pin changes are the G-B cases of section 1                                                                                                                                                                                                 |
| Enabled versus disabled differential | `open-domain-differential.test.ts`: 329,833 cases (section 4)                                                                                                                                                                                                                                                                                                                                                               |
| The deletion change                  | Section 1: the classification tool, and two exhaustive sweeps (marks, and signs)                                                                                                                                                                                                                                                                                                                                            |
| Surviving-note marks                 | `open-structural-edits.test.ts`, property test: 300 generated documents × 12 edits in each state. 0 marks lost on a surviving note. Marks deliberately deleted with their note are counted apart (321 enabled, 322 disabled). Undo and redo are exact                                                                                                                                                                       |
| Accidentals and effective pitch      | The same property test (insert, delete, split and merge on named and unnamed groups, with flats on B); the signed sources of the differential; the sign sweep of section 1; the unchanged CN-2 accidental suites                                                                                                                                                                                                            |
| Identity and history                 | The property test checks group and note IDs per ADR 0029 for every command, and one undoable history entry per accepted edit; the differential checks identity on every new success                                                                                                                                                                                                                                         |
| Technical limit                      | `open-structural-edits.test.ts`: insert 254→255 accepted and 255→256 refused unchanged; merge 200+55 accepted, and 200+56, 255+1 and 1+255 refused; paste of a 255-note group accepted and a 256-note snapshot refused as `technical-limit` with the document unchanged (`invalid-music` when disabled; unsafe pitch and a disallowed form keep their rejections); at 255, moving, marking, deleting and splitting all work |
| Rhythmic signs                       | The preflight regressions (`sign-placement-totality.test.ts`) pass unchanged. Every enabled document of the property test lays out (every fourth step)                                                                                                                                                                                                                                                                      |
| v10 with the switch off              | Every reached document of the disabled property test, every G-B result, and every bundled example round-trips through the v10 writer and reader                                                                                                                                                                                                                                                                             |
| Disabled-state ingress               | Section 5                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Activation test isolation            | Section 6                                                                                                                                                                                                                                                                                                                                                                                                                   |

## 4. Enabled versus disabled

`open-domain-differential.test.ts` runs every case through two module
graphs, one with the switch off and one with it on (section 6).

**Sources.**

- The T1 and T2 single-group sources (2,436): plain and marked.
- Every pair of short groups, for merge.
- The signed sources: every plain source with a B, with a flat or a
  natural owned by its canonical owner, before a one-note B group.

**Rules.** Each is asserted for every case:

1. **Disabled successes are unchanged.** Every case that succeeds with
   the switch off has an identical result with it on.
2. **Other refusals stay refused.** A case refused with the switch off
   for any reason other than contour or length is refused identically
   with it on. Off, contour and length are both `unsupported-contour`
   (owner decision 3). For deletion, the refusal is identified by the
   survivors' contour.
3. **New successes are sound.** Where a contour or length refusal
   becomes a success, the result must satisfy all of the following:
   - every group is valid in the enabled domain;
   - no note or group ID is introduced, except the inserted note;
   - none is lost, except the deleted note and the group a merge
     absorbs;
   - the notes keep their order;
   - every surviving note is unchanged, field by field;
   - the accidentals stay valid;
   - every surviving note keeps its effective pitch, except where the
     sign governing it was deleted with its owner (counted).

Transitions, by family. “Contour refusal” is `unsupported-contour` with
the switch off.

| Family (sources)     | Cases  | Identical success | Identical refusal | → unnamed ≤ 5 | → unnamed > 5 | → `authored-notation` | → `accidental-ownership-transfer` |
| -------------------- | ------ | ----------------- | ----------------- | ------------- | ------------- | --------------------- | --------------------------------- |
| insert (plain, 1–4)  | 55,174 | 6,874             | 0                 | 48,300        | 0             | 0                     | 0                                 |
| insert (plain, 5)    | 9,702  | 0                 | 0                 | 0             | 9,702         | 0                     | 0                                 |
| insert (marked)      | 19,099 | 2,639             | 2,824             | 6,926         | 4,576         | 2,134                 | 0                                 |
| insert (flat-signed) | 59,843 | 5,667             | 157               | 41,912        | 9,152         | 0                     | 2,955                             |
| delete (T1, T2)      | 9,279  | 8,463             | 98                | 718           | 0             | 0                     | 0                                 |
| delete (signed)      | 13,652 | 12,782            | 0                 | 870           | 0             | 0                     | 0                                 |
| merge                | 13,225 | 1,092             | 0                 | 4,908         | 7,225         | 0                     | 0                                 |
| split                | 6,843  | 6,785             | 58                | 0             | 0             | 0                     | 0                                 |
| move note            | 18,558 | 14,972            | 3,586             | 0             | 0             | 0                     | 0                                 |
| move neume           | 7,308  | 7,308             | 0                 | 0             | 0             | 0                     | 0                                 |
| modifiers            | 55,674 | 21,139            | 34,535            | 0             | 0             | 0                     | 0                                 |
| form                 | 37,116 | 234               | 36,882            | 0             | 0             | 0                     | 0                                 |
| mora scope           | 17,052 | 3,059             | 13,993            | 0             | 0             | 0                     | 0                                 |
| liquescence          | 4,872  | 58                | 4,814             | 0             | 0             | 0                     | 0                                 |
| paste                | 2,436  | 2,436             | 0                 | 0             | 0             | 0                     | 0                                 |

**What the counts show.**

- **Totals:** 329,833 cases, 134,289 new successes and 5,089 changed
  refusals. Every new success comes from a contour or length refusal.
  The flat-signed inserts are tested in four parts (lengths 1–3, two
  halves of 4, and 5), for the hosted time budget.
- **Changed refusals, `authored-notation` (2,134):** inserts into a
  group with a form, such as a quilismatic Podatus. The result would be
  an unnamed group carrying a form, which no unnamed group allows.
- **Changed refusals, `accidental-ownership-transfer` (2,955):** inserts
  whose new note would take over the canonical ownership of the sign.
  With the switch on, the structural rule's guard still refuses them. Both prove that the rules after the
  contour still apply.
- **Signed deletions:** in 47 of the 870 new successes, the deleted note
  owned the sign, which goes with it, and a note it governed follows the
  next sign. That is deliberate deletion; every other effective pitch is
  unchanged.
- **Families that never open:** split, the pitch and mark edits, mora
  scope, liquescence and paste. A part of a named figure is named, those
  edits never reclassify, and the figure-only commands need a figure.
- **Naturals:** the signed inserts use flats only. A natural is owned,
  placed and reconciled by the same rules, and gave identical tallies
  when both ran. The signed deletions use both.

## 5. Disabled-state ingress

Every path by which a group can enter a production document, with the
boundary that guards it. All evidence is in
`state/disabled-ingress.test.ts`, with the production switch (off),
unless another file is named.

The inventory was enumerated from the code: every production file that
builds a document's groups or decodes a document. The suite pins that
file list, so a new path fails until it is reviewed. The layout files on
that list name `neumes` in their own positioned output types.

In the table, **direct** means a test drives the path itself. **Shared**
means the path's entry point is not exercised, but it reaches a tested
boundary through a single call, named in the table.

| Path                                                         | Validation boundary                                                                                                       | Evidence                                                                                                                                                                               |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Insert a note, merge, split (`structural-neume-edit.ts`)     | `regroup` → `validateGroup`: named only while off; a sixth note is `unsupported-contour`                                  | Direct (an unnamed insert, a sixth note, two seven-note merges; split parts stay named). The differential families (section 4) and the unchanged base pins                             |
| Delete a note                                                | `normalizeNeumeAfterNoteDeletion` → `isValidGroup`                                                                        | Direct (survivors 1, 1, 2 refused). The delete families, the G-B sweeps                                                                                                                |
| Move a note or a group; marks; forms                         | `mapGroupNotes` (never reclassifies; only admitted groups) and `isValidGroup`                                             | Direct (0, 0, 2 refused; neume moves; a mora on a non-final note of a Torculus resupinus refused). The differential: these families never open                                         |
| Mora scope, liquescence                                      | Require a derived figure; liquescence rebuilds through `groupOfFigure`                                                    | The differential: never open. Shared: the figure test precedes every change                                                                                                            |
| Delete a group                                               | Removes groups only; builds none                                                                                          | Shared (`delete-neume.ts` filters `neumes`)                                                                                                                                            |
| Typed insertion (`insertNeume`, `insertFigure`)              | `figureAs` over the group; `hasGroupCardinality` for a figure                                                             | Direct (unnamed, 6-note and 256-note groups; a figure tuple grown to six)                                                                                                              |
| Palette insertion (`insertEditorNeume`)                      | `groupNotes` then `figureAs(tool kind)`                                                                                   | Direct (pitches that do not form the tool's figure)                                                                                                                                    |
| Note entry tool, and its preview                             | `evaluateNoteEntry`: the insertion commands, then a derived figure required                                               | Direct for `evaluateNoteEntry` (an unnamed append, a sixth note). The preview: shared (`renderNoteEntryPreview` calls `evaluateNoteEntry`), and the production-preview Playwright step |
| Paste (the in-memory musical clipboard)                      | `pasteMusicalPassage`: every pasted group through `isValidGroup`                                                          | Direct (unnamed and six-note snapshots: `invalid-music`). The system clipboard carries lyric text only (`SyllableControls.tsx`), never groups                                          |
| Clef change with melody preservation                         | `preserveClefMelodyResult` → `isValidGroup` per group                                                                     | Direct (an unnamed candidate: `invalid-candidate`)                                                                                                                                     |
| File import (`DocumentControls.tsx`)                         | `decodeDocument`: each record needs a kind; its notes must form that kind's figure (`isValidNeume`), then `groupOfFigure` | Direct on `decodeDocument` (a mislabelled kind, six notes under a five-note kind, a kind-less record). The component: shared (its one call)                                            |
| Hydration and autosave recovery (`use-persisted-session.ts`) | `BrowserDocument.load` → `decodeDocument`; on failure, the fallback document and the recovery prompt                      | Direct (`load` with each crafted text in storage). The hook: shared (it calls `persistence.load`)                                                                                      |
| Cross-tab updates (the `storage` event)                      | `BrowserDocument.check` → `decodeDocument`; on failure, the tab blocks for recovery                                       | Direct (`check` after a foreign write of each crafted text)                                                                                                                            |
| Bundled examples                                             | `loadBundledExample` → `decodeDocument`                                                                                   | Direct (every example: named figures of at most five notes, v10)                                                                                                                       |
| Initial document                                             | `exampleDocument`, a static document                                                                                      | Direct (named figures only)                                                                                                                                                            |
| Undo and redo                                                | Replay snapshots that the paths above produced                                                                            | Direct (a refused edit adds no entry; every replayed document is named and v10)                                                                                                        |
| Writer                                                       | `encodeDocument` writes kinds, so it refuses a group with no figure                                                       | Direct (an unnamed group throws), in both states                                                                                                                                       |
| Lyric, division, accidental and title edits                  | Build no group: they do not write `neumes`                                                                                | The pinned file list                                                                                                                                                                   |

**Conclusion.** With the switch off, every boundary in the table is
today's named validity. `validateGroup` is the only reader of the
switch, and with it off it returns exactly the base result. So no
unnamed or over-length group can enter a production document.

**Persistence.**

- No file under `src/editor/persistence/` changed:
  `git diff cf2aa10 -- src/editor/persistence` is empty.
- With the switch off, every valid document is v10-expressible. Validity
  is the base's named validity, and the v10 writer and reader accept
  every named figure. Directly, these all round-trip at v10:
  - every document reached by the disabled property test;
  - every G-B result;
  - every bundled example;
  - every replayed history state.

## 6. Activation test isolation

How the enabled state is reached in tests, and why it cannot leak.

- **One substitution point.** Only `open-groups-test-support.ts` replaces
  the switch module (`vi.resetModules`, then `vi.doMock`). Only test
  files import it. `open-groups.test.ts` pins both facts by scanning
  every source file for module mocks and for importers.
- **Each graph is checked before use.** `inSwitchState` returns a graph
  only after two checks:
  - the switch value the graph holds is the requested one;
  - the graph's own `validateGroup`, the one instance its commands
    share, behaves in that state on a probe: an unnamed group refused
    off, valid on.

  A mutation check replaced the mock's value with a constant `false`.
  The loader then threw “The switch module was not replaced” in every
  enabled suite, and no case ran.

- **Cold-cache regression.** An unmock between two loads once left an
  enabled graph on the real module, on a cold transform cache. The
  loader no longer unmocks. `open-groups.test.ts` alternates the states
  five times, keeps every graph, and checks each one through a command
  afterwards. All the dual-state suites pass in five consecutive
  cold-cache runs, each started by touching the loader.
- **No leak between configurations.**
  - Vitest isolates the module registry of each test file; the
    repository does not change that default.
  - Within a file, the statically imported modules load before any
    substitution, and they stay disabled; this is tested.
  - Each load resets the registry first.
- **No path into the production build.**
  - The loader and the tests are not reachable from `main.tsx`.
  - The built bundle contains neither `doMock` nor the loader.
  - `vite.config.ts`, `package.json` and the Pages workflow do not name
    the switch.
  - No production module reads `import.meta.env` or `process.env`; this
    is tested.
  - The production-preview Playwright step still refuses an unsupported
    contour.

## 7. Owner decisions on the reported deviations

Accepted at the preliminary review of PR #201 and written into the
[plan](../../plans/cn-5b-open-ended-note-groups.md#cn-5b-4-open-domain-behind-the-switch-the-deletion-change):

1. **G-B pin locations.** The G-B pins are the deletion digest in
   `deletion-normalization.test.ts` and the affected named tests.
   `command-family-pins` and `command-supplemental-pins` run no note
   deletion, so they do not change.
2. **Enabled browser configurations.** The enabled browser
   configurations wait until CN-5B-5. That milestone must establish the
   isolated enabled dev-fixture and optimized-build Playwright
   configurations without affecting the production deployment. The
   CN-5B-4 enabled evidence is unit level (section 6).
3. **The limit with the switch off.** The existing `unsupported-contour`
   rejection is preserved with the switch off, for any group over five
   notes. `technical-limit` applies only with the switch on.

## 8. Not changed

- The CN-5B-5 editor surfaces and the CN-5B-7 note entry.
- v11. No file under `src/editor/persistence/` changed, and the writer
  still writes v10 in both states.
- The withheld rules G11a, G12 and G13, and every timeout.
- Issues #163, #183, #188 and #192.

The preflight obligations carry forward to their gates: a
vertical-episema counterexample, the prefix-accidental clearance at −15,
and the visual review of distant horizontal episemata.
