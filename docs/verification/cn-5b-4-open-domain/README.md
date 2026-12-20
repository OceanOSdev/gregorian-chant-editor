# CN-5B-4: open domain behind the switch, and the relaxed deletion

Milestone CN-5B-4 of the
[CN-5B plan](../../plans/cn-5b-open-ended-note-groups.md#cn-5b-4-open-domain-behind-the-switch-the-deletion-change),
under [ADR 0031](../../adrs/0031-open-ended-note-groups-as-neumatic-elements.md)
and the [CN-5A design](../../research/cn-5a/design.md). Base: `master` at
`cf2aa10` (PR #200 merged).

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

| Entry         | Before (counts)                                                 | After (counts)                                                  |
| ------------- | --------------------------------------------------------------- | --------------------------------------------------------------- |
| `porrectus/3` | `b71f7759…` (unchanged 4,176, normalized 7,668)                 | `e50f5ed5…` (unchanged 3,771, normalized 8,073)                 |
| `torculus/3`  | `87182a84…` (unchanged 4,176, normalized 7,668)                 | `5e2025cc…` (unchanged 3,771, normalized 8,073)                 |
| `total`       | `f57052a9…` (unchanged 38,570, removed 138, normalized 105,201) | `8b2b7a94…` (unchanged 37,760, removed 138, normalized 106,011) |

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
deletion, and undo restores it.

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
  structural commands gain the `technical-limit` rejection.

Only `neume.ts` imports the switch. `vite.config.ts`, `package.json` and
the Pages workflow do not name it, and no production module reads an
environment value (`open-groups.test.ts`). The built bundle contains no
test substitution. No file under `src/editor/persistence/` changed.

## 3. Verification gate results

All on the implementation commits of this branch. Counts are asserted in
the named tests.

| Gate item                            | Evidence                                                                                                                                                                                                                                                                         |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Geometry baseline, against `3623ba7` | `node scripts/verification/geometry-baseline.mjs 3623ba7 HEAD`: 295,090 cases, IDENTICAL                                                                                                                                                                                         |
| Geometry baseline, against `cf2aa10` | `node scripts/verification/geometry-baseline.mjs cf2aa10 HEAD`: 295,090 cases, IDENTICAL                                                                                                                                                                                         |
| Layout equivalence                   | `node scripts/verification/layout-baseline.mjs <ref> HEAD`: 58 cases, IDENTICAL against both                                                                                                                                                                                     |
| Disabled-state command differential  | With the deletion rule still in place (commit `b7efc62`), all 3,394 base tests pass unchanged, every command family, supplemental, structural and deletion pin included. The only pin changes after it are the G-B cases of section 1                                            |
| Enabled versus disabled differential | `open-domain-differential.test.ts`: 256,338 cases in 13 groups. Every disabled success is identical when enabled. Differences: 82,355 new successes and 2,134 changed rejections, all where the disabled rejection was for contour or length (section 4)                         |
| The deletion change                  | Section 1                                                                                                                                                                                                                                                                        |
| Surviving-note marks                 | `open-structural-edits.test.ts`, property test: 300 generated documents × 12 edits in each state; 0 marks lost on a surviving note; marks deliberately deleted with their note are counted apart (321 enabled, 322 disabled); undo and redo exact                                |
| Accidentals and effective pitch      | The same property test (insert, delete, split, merge on named and unnamed groups, with flats on B), `relaxed-deletion.test.ts`, and the unchanged CN-2 accidental suites                                                                                                         |
| Identity and history                 | The same property test checks group and note IDs per ADR 0029 for every command, and one undoable history entry per accepted edit                                                                                                                                                |
| Technical limit                      | `open-structural-edits.test.ts`: insert 254→255 accepted and 255→256 refused unchanged; merge 200+55 accepted, and 200+56, 255+1 and 1+255 refused; paste of a 255-note group accepted and a 256-note snapshot refused; at 255, moving, marking, deleting and splitting all work |
| Rhythmic signs                       | The preflight regressions (`sign-placement-totality.test.ts`) pass unchanged. Every enabled document of the property test lays out (every fourth step)                                                                                                                           |
| Disabled-state ingress               | Section 5                                                                                                                                                                                                                                                                        |

## 4. What the switch opens

`open-domain-differential.test.ts` covers, in both states:

- the T1 and T2 single-group sources (2,436) under every insert slot and
  pitch, deletion, split, note and neume move, mark, form, mora scope,
  liquescence and paste;
- every pair of short groups for merge.

| Family                    | Cases   | New successes | Changed rejections |
| ------------------------- | ------- | ------------- | ------------------ |
| insert (unmarked, 1–4)    | 55,174  | 48,300        | 0                  |
| insert (unmarked, 5)      | 9,702   | 9,702         | 0                  |
| insert (marked)           | 19,099  | 11,502        | 2,134              |
| delete                    | 9,279   | 718           | 0                  |
| merge                     | 13,225  | 12,133        | 0                  |
| split                     | 6,843   | 0             | 0                  |
| move note, move neume     | 25,866  | 0             | 0                  |
| marks, forms, mora scopes | 109,842 | 0             | 0                  |
| liquescence, paste        | 7,308   | 0             | 0                  |

The 2,134 changed rejections are inserts into a group with a form, such as
a quilismatic Podatus. The result is an unnamed group that would carry the
form. Off, the rejection is `unsupported-contour`; on, it is
`authored-notation`, because an unnamed group allows no form. Split, the
pitch and mark edits, and paste open nothing. A part of a named figure is
named, and those edits never reclassify.

## 5. Disabled-state ingress

`state/disabled-ingress.test.ts`, with the production switch (off). The
paths were enumerated from the code, and each attempt is refused with the
document unchanged:

- **Structural commands.** Insert (an unnamed contour, a sixth note), merge
  (seven notes), delete (survivors 1, 1, 2), and split (its parts stay
  named).
- **Pitch and mark edits.** A note move that would make 0, 0, 2, neume
  moves, and a mora on a non-final note.
- **Insertion.** `insertNeume` with an unnamed, six-note or 256-note group;
  `insertFigure` with a figure tuple grown past five; palette insertion
  with pitches that do not form the tool's figure.
- **Paste.** A snapshot holding an unnamed or six-note group.
- **Clef changes.** Clef melody preservation with a candidate that holds
  an unnamed group.
- **Note entry.** The Note entry tool, which its preview evaluates through
  the same function: an unnamed append, and a sixth note.
- **Files and storage.** File import, hydration, autosave recovery and
  cross-tab updates: a mislabelled kind, six notes under a five-note kind,
  and a kind-less group record are all refused by `decodeDocument`.
  `BrowserDocument` keeps the fallback and asks for recovery. The writer
  refuses an unnamed group.
- **Bundled content.** The bundled examples and the initial document hold
  named figures only, and persist at v10.
- **Undo and redo.** They replay only documents these paths produced.

The production preview check that the plan asks for is the existing step of
`tests/e2e/incremental-note-entry.spec.ts` that expects “pitch cannot
extend this figure”. It runs on the production build.

## 6. Conflicts with the plan and current infrastructure

Reported here rather than resolved by widening scope:

1. **Which pins move.** The plan expected the G-B pin changes in
   `command-family-pins` and `command-supplemental-pins`. Neither file runs
   note deletion, so neither changes. The deletion pins are in
   `deletion-normalization.test.ts` and the named tests of section 1.
2. **Enabled builds in the browser.** The plan's section 2 describes an
   enabled dev-fixture server and a second, enabled optimized Playwright
   build. They are not built here. With the switch on, the editor surfaces
   (labels, the note context toolbar, announcements, playback) still assume
   a figure, which is CN-5B-5's work, and the CN-5B-4 gate is met by unit
   evidence. The isolated enabled configuration is therefore the unit-test
   module replacement alone. It cannot reach the Pages path: it lives in
   test files that the build does not bundle (checked on `dist`), and no
   build input names the switch. The browser-level enabled build is due
   when an enabled surface first needs browser verification.
3. **The disabled limit.** The technical limit applies only with the switch
   on. With it off, any group of more than five notes is
   `unsupported-contour`, which keeps disabled outcomes equal to the base.
   It is still checked before classification, independently of it.

## 7. Not changed

- The CN-5B-5 editor surfaces and the CN-5B-7 note entry.
- v11. No file under `src/editor/persistence/` changed, and the writer
  still writes v10 in both states.
- The withheld rules G11a, G12 and G13, and every timeout.
- Issues #163, #183, #188 and #192.

The preflight obligations carry forward to their gates: a
vertical-episema counterexample, the prefix-accidental clearance at −15,
and the visual review of distant horizontal episemata.
