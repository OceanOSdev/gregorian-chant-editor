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
