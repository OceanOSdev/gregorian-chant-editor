# Compositional neume architecture: evidence record

2026-12-09. This directory holds the evidence behind
[Proposed ADR 0029](../../adrs/0029-derive-neume-figures-from-open-note-groups.md)
and the [CN plan](../../plans/compositional-neume-architecture.md).

## Original architectural audit

- File: [`architectural-audit-2026-12-09.md`](architectural-audit-2026-12-09.md)
- SHA-256: `fb9791b268e67ac993c2e5e947a119390b73574429d6c3dd5e08a7f4fa32d16f`
- Size: 47,439 bytes
- Investigation baseline: `master` at
  `f167bfaf2ba4a4c639fadb3b12afe95745af5a0a`

Verify it with:

```sh
sha256sum docs/verification/compositional-neume-architecture/architectural-audit-2026-12-09.md
```

The file is a byte-for-byte copy of the audit the owner reviewed on
2026-12-09. It is listed in `.prettierignore` so that formatting never changes
it. **Do not edit it.** It is a historical record of what was found and
proposed at that point, including its hypotheses and limitations. Later
decisions belong in the ADR and the plan, not in the audit.

The audit was written from source and documentation reading. No test suite or
browser matrix was run for it, and it says so.

## Owner review notes that qualify the audit

The owner approved Alternative C in principle on 2026-12-09 and recorded the
following refinements. They are listed here so a reader of the audit knows
where it was superseded or sharpened. The audit text is unchanged.

| Audit passage                                                                                   | Qualification                                                                                                                                                                                                                                                                                                |
| ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| §8 Alternative C sketch: one derived `NeumeFigure` that also carries composite segments         | Classification and engraving resolution are separate responsibilities. A named figure does not determine one engraving partition. See ADR 0029, "Four layers".                                                                                                                                               |
| §9 and §13 Q3: a stored, checked figure name guards against silent re-engraving                 | It does not. The name can stay the same while the partition changes. Stability is pursued through documented defaults, authored overrides, version-aware compatibility and regression tests.                                                                                                                 |
| §12 step 1 and §14 CN-1: reroute deletion normalization through the classifier in the same step | Classification and editing policy are separate. A general classifier would turn equal-pitch survivors of a Torculus or Porrectus into a Bistropha, which today is a rejection. The deletion refactor is conditional on differential evidence and may be a later, separate step. See the plan's CN-1 section. |
| §8 sketch: `breakBefore?: true`                                                                 | Not adopted as the junction representation. Default connection, unjoined construction, authored cuts and spacing are to be investigated separately.                                                                                                                                                          |
| §9: "none or final note" as the composite mora default                                          | Not adopted as a permanent universal rule. Local engraving-context validity is to be investigated.                                                                                                                                                                                                           |
| §14 milestone table                                                                             | Replaced by the provisional milestones in the plan (CN-5 is split into design and implementation).                                                                                                                                                                                                           |
| Appendix B GABC details                                                                         | Unverified recollection, as the appendix states. They are not architecture contracts until checked against the Gregorio documentation.                                                                                                                                                                       |

## Additional source checks made for CN-0

These were checked against source at the same baseline while preparing the plan.
They were not run as tests.

- `normalizeNeumeAfterNoteDeletion` (`src/editor/domain/neume.ts`) validates
  its result differently by branch. The three-note Scandicus, Torculus,
  Climacus and Porrectus branches and the two-note fallthrough check only
  `hasValidNoteForms`. The compound, Pes subpunctis, repeated-note and
  extended Scandicus/Climacus branches check `isValidNeume`.
- The Torculus/Climacus/Porrectus branch returns the input neume when the two
  survivors have equal pitch. Existing tests assert this
  (`src/editor/domain/neume.test.ts`, "returns the exact Torculus when equal
  outer notes are unrepresentable"; `src/editor/commands/delete-note.test.ts`,
  "rejects equal-outer middle deletion without document or history changes").
- Staff-position validity is not uniform. `staffPosition()` accepts any
  integer (`Number.isInteger`). `isValidNeume` makes no integer check. Native
  import requires safe integers (`Number.isSafeInteger`). The CN plan's
  classifier input contract follows the domain, not the import boundary. See
  "Domain validity of a staff position" in the
  [CN plan](../../plans/compositional-neume-architecture.md#domain-validity-of-a-staff-position).
  The audit says nothing about this.
- The adjacent-direction-signature counts in the CN plan (121 possible, 19
  supported, for lengths 1–5) were confirmed by a throwaway enumeration over
  `isValidNeume`. It was run once and not committed. CN-1a commits the real
  test.
- The two-note fallthrough builds `{ id, kind: 'punctum', notes }`, which is
  how a liquescent pair's appearance is dropped (ADR 0027 D5). That is an
  editing policy, not a classification result.

## CN-1a: contour classifier agreement evidence

Base: CN-0 merge `bc3b99efab8b276251531388f45178051e6907ae` (PR #162). ADR 0029
remains Proposed.

`classifyContour(notes: readonly Pick<ChantNote, 'staffPosition'>[])`
(`src/editor/domain/classify-contour.ts`) returns `Neume['kind'] | null`. It
builds the adjacent-direction signature by comparing positions, never
subtracting them, and looks the signature up in a fixed 19-entry table. It
has no production caller. `staffPosition`, `isValidNeume`, persistence
validation, deletion normalization and native v10 are unchanged.

The tests are in `src/editor/domain/classify-contour.test.ts`. The oracle is
the current `isValidNeume`, asked about each of the 14 kinds, and never the
classifier. Results on 2026-12-09: 25 tests passed, about 2 s in total (re-run after the PR #164 review correction).

| Evidence                         | Inventory                                                                                                                                                                                                       | Result                                                                                                                                                                               |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Signature inventory              | All 121 signatures of length 1–5, generated. Each is realized at 6 origins × 5 interval patterns (3,630 sequences × 14 kinds).                                                                                  | Per length 1/3/9/27/81 possible and 1/3/5/7/3 supported. 19 supported, 102 unsupported. Exact signature-to-kind table matched. No signature valid under two kinds.                   |
| Pitch window                     | Every sequence of 1–5 pitches over `[-4, -1, 0, 1, 3, 6, 10]`: 19,607 sequences × 14 kinds.                                                                                                                     | 1,883 valid (every kind at least 7 times), 17,724 valid under no kind. Classifier agreed on all. None valid twice.                                                                   |
| Interval and transposition       | All 121 signatures at the 30 small-integer realizations, and at 7 large realizations from 2^53 to 2^1000.                                                                                                       | Invariant wherever the represented signature is the intended one. Validator agreement on every large realization, collapsed or not.                                                  |
| Decorated neumes                 | For each supported signature, every same-length kind × every allowed form × mora, episema and vertical-episema subsets × no, diminutive or augmentative-descending liquescence: 1,535,304 candidates.           | 11,008 accepted, all of the signature's own kind, all classified to it. Decoration never made another kind valid. Every allowed form pattern was accepted; see the correction below. |
| Bundled examples                 | All 10 `*.chant.json` files, 1,221 neumes: 880 Punctum, 120 Clivis, 88 Podatus, 65 Climacus, 26 Porrectus, 16 Pes subpunctis, 13 Scandicus, 7 Torculus, 2 each Bistropha, Torculus resupinus, Porrectus flexus. | Every neume classifies to its stored kind.                                                                                                                                           |
| Unsupported lengths and contours | 0, 6 and 12 notes, and named unsupported 4- and 5-note contours.                                                                                                                                                | `null`. No kind validates any of them.                                                                                                                                               |
| `undefined` entries              | Every incomplete pattern of 1–5 slots in 3 pitch shapes: 171 arrays.                                                                                                                                            | `null`, no throw. `isValidNeume` rejects every kind: agreement.                                                                                                                      |
| Holes (sparse arrays)            | The same 171 patterns, as holes.                                                                                                                                                                                | Classifier: `null`, no throw, as an independent guarantee. The validator has a known defect (#163); see the finding below.                                                           |
| Purity                           | A proxy records property reads. Frozen input is used.                                                                                                                                                           | Only `staffPosition` is read. Input is unchanged.                                                                                                                                    |

Decorated-inventory correction (PR #164 review). The first version of the
form generator passed the length of the partial note list, not the neume's
total cardinality, to `allowedNoteForms`. It therefore never offered the
quilisma on the middle note of a three-note Scandicus, which is allowed only
when the neume has exactly three notes. With the total cardinality passed,
the inventory gains exactly the `scandicus/3:-,quilisma,-` pattern:

- Candidates: 1,527,624 → 1,535,304 (+7,680 = 5 three-note signatures × 512
  mora, episema and vertical-episema subsets × 3 liquescence choices).
- Accepted: 10,816 → 11,008 (+192, all quilismatic three-note Scandicus).
  Scandicus goes from 2,752 to 2,944. Every other kind, and every previously
  generated form pattern, has the same count as before.
- Accepted by kind: Punctum 24, Podatus 144, Clivis 72, Bistropha 16,
  Scandicus 2,944, Climacus 2,752, Torculus 192, Porrectus 192, Tristropha
  64, Pes subpunctis 2,560, and each compound kind 512.
- Accepted form patterns now include the ordinary, virga and inclinatum
  Punctum (8 each), the ordinary (80) and quilismatic (64) Podatus, and the
  ordinary and quilismatic three-note Scandicus (192 each). The test asserts
  each of them. It also asserts that the generated four- and five-note
  Scandicus patterns are only the ordinary one, so the three-note quilisma
  is never inherited.
- A mutation check reinstated the old cardinality and the test failed on the
  missing `scandicus/3:-,quilisma,-` pattern.

Precision. From 2^53, a +1 step can round back to the same value. Of the 121
unit-step realizations there, 56 keep their intended signature and 65
collapse. At 2^1000 a unit step is lost, so only the 5 all-unison signatures
survive. Realizations with 2, 256, 2^58, 2^60 or 2^999 steps keep all 121
signatures. The confirmed 2^60 → 2^61 Podatus classifies as `podatus`, and
`[-MAX_VALUE, MAX_VALUE, -MAX_VALUE, MAX_VALUE]` classifies as
`torculus-resupinus` in agreement with the validator.

### Finding: `isValidNeume` does not reject every sparse array (known defect)

The CN-1a plan first said that sparse arrays, "which the type forbids but
`isValidNeume` already tolerates by returning `false`", return `null`. The
CN-1a tests showed that for sparse arrays both halves of that are wrong.
TypeScript allows sparse arrays: `new Array<ChantNote>(2)` is a well-typed
`ChantNote[]` with two holes. And the validator does not reject all of them.
The owner approved option A on 2026-12-09. The classifier keeps returning
`null`, the plan now separates agreement from defensive handling (see "Input
contract" in the
[CN plan](../../plans/compositional-neume-architecture.md#input-contract)),
and the validator defect is tracked separately as
[issue #163](https://github.com/OceanOSdev/gregorian-chant-editor/issues/163).
It is not fixed in CN-1a.

**Cause.** The validator's array helpers skip holes. The opening
`neume.notes.some((note) => !note || …)` (`src/editor/domain/neume.ts:71`)
never sees a missing slot. The Bistropha/Tristropha branch (`:105-110`) uses
`every`, which also skips holes, and reads `neume.notes[0].staffPosition`.
The Pes subpunctis branch (`:89-103`) destructures `[first, apex, ...tail]`,
which turns holes into `undefined`, and then dereferences them in
`tail.every`. The other branches check every slot and reject holes.

**Evidence.** 171 sparse arrays: every array of 1–5 slots with at least one
hole (1 + 3 + 7 + 15 + 31 hole patterns), each with unison, ascending and
descending pitches. Each was tested against all 14 kinds, for 2,394
validator cases:

| Validator outcome             | Cases | Kinds and representative examples                                                                                                                                          |
| ----------------------------- | ----: | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Rejected (`false`)            | 2,362 | All kinds                                                                                                                                                                  |
| Incorrectly accepted (`true`) |    14 | Bistropha and Tristropha only: all-hole arrays (two holes is a "valid" Bistropha, three a Tristropha), and arrays whose present notes are a unison, such as `[n(3), hole]` |
| Threw `TypeError`             |    18 | Bistropha and Tristropha with a hole in slot 0 and a later note, such as `[hole, n(3)]`. Pes subpunctis with a hole after the apex, such as `[n(0), n(1), hole, hole]`.    |

The classifier returned `null`, without throwing, for every one of the 171
sparse arrays. That is an independent defensive guarantee, not an agreement
claim.

Explicit `undefined` entries, in the same 171 patterns, are handled
correctly. `isValidNeume` rejects every one for every kind, and the
classifier returns `null`, so here the two agree.

`src/editor/domain/classify-contour.test.ts` keeps a characterization test,
"characterizes the known isValidNeume sparse-array defect (#163)". It pins
the current, defective validator behavior so that it is neither hidden nor
silently changed. It is not a contract. When #163 is fixed, it must be
revisited: the validator should then reject every sparse array without
throwing, agreeing with the classifier.

## CN-1b: deletion normalization through classification

Base: CN-1a merge `85eb637c9fb86115b149ae77eaac8b9bc334f9b2` (PR #164). ADR 0029
remains Proposed. Issue #163 is out of scope; no sparse array is compared.

### Existing deletion policy (pre-CN-1b, read from source and confirmed by the differential)

| Source                                     | Transition                                                                                                       | Validity check               |
| ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| Any, unknown note ID                       | Input returned unchanged                                                                                         | —                            |
| Punctum                                    | `null` (the neume is removed)                                                                                    | —                            |
| Podatus, Clivis, including liquescent ones | Punctum `{ id, kind, notes }`; the liquescence is dropped (ADR 0027 D5)                                          | `hasValidNoteForms`          |
| Bistropha / Tristropha                     | Punctum / Bistropha                                                                                              | `isValidNeume`               |
| Three-note Scandicus / Climacus            | Podatus / Clivis                                                                                                 | `hasValidNoteForms`          |
| Torculus, Porrectus                        | Podatus or Clivis by the survivors' order. Equal survivors reject, although a classifier calls them a Bistropha. | `hasValidNoteForms`          |
| Four- and five-note Scandicus / Climacus   | Same family, one note shorter                                                                                    | `isValidNeume`               |
| Pes subtripunctis                          | Pes subbipunctis, else four-note Climacus; anything else rejects                                                 | `isValidNeume` (first valid) |
| Pes subbipunctis                           | Torculus, else three-note Climacus; anything else rejects                                                        | `isValidNeume` (first valid) |
| Compound four-note kinds                   | The three-note kind named by the survivors' contour; an adjacent unison rejects                                  | `isValidNeume`               |

Every accepted result keeps the neume ID and the surviving note objects in
order, and is rebuilt as `{ id, kind, notes }`. A form or mark that the
result does not allow rejects the deletion instead of being dropped or moved.
Rejection returns the input reference itself.

### Candidate and replacement

The production function is now (`src/editor/domain/neume.ts`):

1. Return the input when the ID is absent, and `null` when no note survives.
2. Name the survivors' figure with `classifyContour`.
3. Apply one editing policy: a directional figure never reduces to a
   repeated-note one (Bistropha, Tristropha). This is the equal-outer
   Torculus/Porrectus rejection.
4. Rebuild `{ id, kind, notes }` with a small kind-to-tuple helper, so D5
   liquescence removal is unchanged.
5. Accept the result only if `isValidNeume` accepts it, otherwise return the
   input.

Before: `normalizeNeumeAfterNoteDeletion` and two helpers, 188 lines with
ten branches and two validity checks. After: one function and one
kind-to-tuple helper, 73 lines including documentation. `neume.ts` is
+64/−181. Using `isValidNeume` everywhere, in place of the
`hasValidNoteForms` branches, was a hypothesis in the plan. The differential
confirms it on valid input: every two-note mora subset is a valid
Podatus/Clivis scope, and the rebuilt result has no liquescence.

### Differential evidence

`src/editor/domain/deletion-normalization.test.ts`. One kind-independent
inventory: each sequence's kind is the unique kind `isValidNeume` accepts,
never the subject's answer. Every note of every neume, plus an absent ID, is
deleted through both implementations.

- **Pitch tier.** Every valid sequence of 1–5 notes over `[-4, -1, 0, 1, 3, 6,
10]`, with every allowed form (with the cardinality preserved, so the
  quilismatic three-note Scandicus is present), every mora scope allowed for
  each liquescence, and every liquescence: 4,431 neumes.
- **Mark tier.** Every horizontal-episema × vertical-episema subset as well.
  For 1–3 notes this covers every valid sequence over `[0, 1, 2, 4]`. For 4–5
  notes it is reduced, as the plan allows, to 15 named realizations: one per
  supported signature plus survivors that meet in a unison. 24,752 neumes.
- **Totals.** 29,183 valid neumes, 143,909 deletions, 22 source variants
  (kind, length and liquescence), and 42 distinct transitions. The tests
  assert the full transition set and that an absent ID is a no-op for every
  source. They also assert named form coverage (ordinary, virga and
  inclinatum Punctum; ordinary and quilismatic Podatus and three-note
  Scandicus; no quilisma on four- or five-note Scandicus) and episema and
  vertical-episema coverage on every note slot of every source.
- **Assertions per case.** Both return the input reference, or both return
  `null`, or both return results with the same own keys and values, the same
  neume ID and the same note objects by reference in survivor order. So no ID,
  order or authored mark differs, and none moves between notes.
- **17 named cases.** Equal-outer Torculus and Porrectus. Quilismatic Podatus
  and Scandicus, accepted and rejected. Epiphonus, augmentative pes and
  cephalicus survivors (no `liquescence` key). Pes subtripunctis to four-note
  Climacus, and its apex deletion leaving a unison. Torculus resupinus and
  Porrectus flexus deletions leaving a unison. Tristropha, Bistropha, Punctum
  and an unknown ID. Each expectation is written from the documented policy
  and checked against both implementations.

Results:

- **Phase A** (commit `37bb64a`): the unchanged production function against
  a test-local candidate. 0 mismatches in 143,909 deletions.
- **Phase B** (commit `c1b62af`): the candidate became the production
  function. The pre-CN-1b function is kept verbatim in the test as a frozen
  reference, checked identical to `85eb637` except for one trailing blank
  line. Same inventory, 0 mismatches. The 20 tests run in about 0.35 s.
- **Mutation check.** With the repeated-note policy removed from production,
  4 tests fail: the differential, both equal-outer named cases and the
  malformed report.

### Malformed-input observations (outside the equivalence claim)

134 deletions over 34 malformed neumes were compared: contour-invalid
neumes, wrong cardinality, disallowed marks or liquescence, and duplicate
note IDs. 21 differ. All are listed in the test. Decoding rejects every one
of these inputs: invalid neumes (`native-document.ts:208`) and duplicate IDs
(`:303`).

- The old function threw a `TypeError` on a two-note "Climacus" (2 cases).
  On a descending "Scandicus" `0,2,1` it returned an invalid descending
  Podatus.
- Over this sample (sparse arrays are excluded), the new function does not
  throw and does not construct an invalid replacement neume. It may return
  an invalid original unchanged. (Narrowed in CN-2 from an earlier, broader
  wording; the test comment says the same.)
- With duplicate IDs, the new function removes every note with that ID. The
  old one varied by branch.

## CN-2: structural neume commands

Branch `feat/cn-2-structural-commands`, base
`a052dfdba60d05cc1a7af19a7db6195b44a23876` (the CN-2 planning merge, PR
#166), merged as PR #167 (`ce09695d59827e0eb32b16d06fb4e5689a49008d`). The [CN-2 plan](../../plans/cn-2-structural-neume-commands.md) states
the contract, the bounded inventories T1–T6 and the inverse contract. The
oracles here do not reuse the code under test. A group's expected kind is
the unique kind among all 14 that `isValidNeume` accepts, never
`classifyContour`. The T3 oracle computes a sign's canonical owner as the
first note of the owner's neume at the same staff position, without
`canonicalBOwner` or the finalizer.

**T2 marked variants.** Forms and mora are exhaustive: every combination of
allowed forms per note and every allowed mora scope, for one realization of
each of the 19 signatures. Episemata are representative, not exhaustive: no
episema, or exactly one note with a horizontal, a vertical or both episemata
(1 + 3n patterns for n notes, not every combination across notes). Named
cases cover episemata on several existing notes at once: 7 insertions and 6
split sources (14 boundaries, one rejected as `authored-notation`) assert
that every existing note survives as the same object, in order, with its
marks; merge's 15 named marked × marked cases mark both operands.

### Asserted inventories

| Tier                        | Cases                                    | Outcome                                                                                                      |
| --------------------------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| T1 insert                   | 64,876 (1,883 sources)                   | matches the oracle; every 2–5-note signature reached; 6-note results reject                                  |
| T1 split                    | 5,502                                    | no rejection; parts are exactly the supported prefixes and suffixes                                          |
| T1 merge                    | 30,535 pairs                             | matches the oracle; every 2–5-note signature reached; all 21,685 six-note pairs reject                       |
| T2 insert                   | 8,655 (553 marked sources)               | 923 accepted, 988 `authored-notation`, 6,744 `unsupported-contour`                                           |
| T2 split                    | 1,341 (529 sources)                      | 1,283 accepted, 58 `authored-notation`                                                                       |
| T2 merge                    | 25,056                                   | 1,104 accepted, 2,364 `authored-notation`, 21,588 `unsupported-contour`; every accepted merge splits back    |
| T2 named marked × marked    | 15                                       | each as named; the 9 accepted split back                                                                     |
| T3 inputs                   | 834 documents                            | —                                                                                                            |
| T3 insert                   | 8,838                                    | 3,756 accepted, 330 `accidental-ownership-transfer`, 4,752 `unsupported-contour`                             |
| T3 split                    | 1,278                                    | all accepted; the `accidentals` array is reused every time                                                   |
| T3 merge                    | 834                                      | 288 accepted, 27 accepted with a canonical owner move, 108 conflict, 90 placement, 27 pitch, 294 unsupported |
| Inverse: insert then delete | 9,513 accepted (T1 + T2 sources)         | restored except 84, all X1 (49 Torculus, 35 Porrectus)                                                       |
| Inverse: split then merge   | 6,785 (every accepted T1 and T2 split)   | all restored, notes by reference                                                                             |
| Inverse: merge then split   | 1,134 T1 + 1,104 T2 + 9 named accepted   | all 2,247 restored, notes by reference and in order                                                          |
| T3 inverses                 | —                                        | inserts restored except 132 X1; splits all restored; merges restored except the 27 X2, pitches unchanged     |
| Persistence classes         | 2,023 (operation, source, result, marks) | each passes `validateDocument` unchanged and round-trips at v10                                              |
| Bundled examples (10)       | 508 splits, 1,211 adjacent merges        | 495 + 19 accepted, each passes `validateDocument`; every rejection returns the input; files unchanged        |

Every accepted T3 result also round-trips at v10. The bundled sweep's merge
rejections are mostly `structural-boundary` (1,087), because most neumes
there start a syllable.

Bundled-example sweep, one independent test per example with its own
asserted counts (the sums equal the row above; a separate test checks that
exactly these ten examples are registered):

| Example                    | Splits                      | Merges                                                                           |
| -------------------------- | --------------------------- | -------------------------------------------------------------------------------- |
| Blessing (Compline)        | —                           | 23 boundary                                                                      |
| Canticle of Simeon         | 17 accepted                 | 116 boundary                                                                     |
| De profundis antiphon      | 2 accepted                  | 11 boundary                                                                      |
| Dies Irae                  | 156 accepted                | 455 boundary, 1 unsupported                                                      |
| Kyrie XI                   | 42 accepted                 | 26 boundary, 12 unsupported, 1 authored                                          |
| Pater noster               | 8 accepted                  | 102 boundary                                                                     |
| Requiem aeternam (Gradual) | 142 accepted, 7 authored    | 13 accepted, 56 boundary, 54 unsupported, 17 authored                            |
| Salva nos                  | 10 accepted                 | 41 boundary                                                                      |
| Salve Regina (Dominican)   | 115 accepted, 6 liquescence | 6 accepted, 128 boundary, 15 unsupported, 1 authored, 3 liquescence, 1 placement |
| Te lucis ante terminum     | 3 accepted                  | 129 boundary                                                                     |

Each example's test passes when run alone (`-t`), and the file passes in
shuffled order (seeds 1, 7 and 42).

### Differences from the planning probe

- **Marked sources: 553, not about 400.** The probe counted horizontal
  episema patterns as 2(n + 1) with duplicates, over 17 signatures. The suite
  uses the representative single-note episema patterns (1 + 3n), over all
  19 signatures. T2 insertion cases (8,655) and split
  cases (1,341) stay within the plan's estimates.
- **T2 merge: 25,056, slightly above the 20,000–25,000 estimate,** for the
  same reason: 553 marked operands instead of 394.
- **T3: 834 inputs, about 8,800 insertions, rather than "low thousands".**
  The plan's dimensions (context sign, punctum sign, explicit placement)
  multiply the probe's input space, which had no placement dimension.
  Rejections of insertion by placement or pitch do not occur in T3, because
  its only explicit anchor is the neume before the target and D2 fixes
  every owner. A7 covers insertion placement with a hand-built document.
- **X1 counts differ from the probe's 120** because the sources differ (the
  CN-1b window and the T2 realizations, not `[0, 1, 2, 4]`). Every exception
  is still X1, as required.

### Runtime

Isolated runs (`npx vitest run <file>`), test time only: `neume-of-contour`
63 ms, `structural-neume-edit` 10 ms, `insert-note-in-neume` 658 ms,
`split-neume` 297 ms, `merge-neumes` 606 ms (including the marked
split-backs), `structural-neume-accidentals` 784 ms,
`structural-neume-contracts` 1.90 s. The bundled-example sweep is
one test per example; the largest, Dies Irae (457 neumes, 612 operations),
takes about 0.64 s, because each command resolves every effective pitch in
the document. The first hosted run had one sweep test over all examples,
with deep-frozen inputs: it took 8.0 s on the runner and hit Vitest's
default 5 s timeout. Freezing doubled the sweep's cost, so the sweep now
guards against mutation with a snapshot instead (atomicity on frozen inputs
stays covered by the command suites), and no timeout was raised. The full
unit suite's wall time went from 22.2–22.4 s at the base to about 23 s.

### Not changed

`classifyContour`, `isValidNeume`, `staffPosition`, the rule tables,
`normalizeNeumeAfterNoteDeletion`, every accidental helper, the native
format and every runtime call site are unchanged, so the geometry baseline
and Playwright were not required. The CN-1a and CN-1b suites pass unchanged,
apart from the step 0 comment.
