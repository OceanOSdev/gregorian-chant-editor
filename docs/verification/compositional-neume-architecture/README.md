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

## CN-3a.1: domain seam and baseline evidence

Branch `feat/cn-3a1-domain-seam`, base
`523f7b6e185d1729f736aca2c5c5f8d9826d797b` (the CN-3 planning merge, PR
#168). The [CN-3 plan](../../plans/cn-3-kind-less-representation.md) states
the types (3.1–3.4), the digest design (7.3) and the CN-3a.1 inventories
(section 8). CN-3a.1 is additive: the stored representation, every
production call site, the native format and ADR 0029 (Proposed) are
unchanged. Commits: the baseline pins against unchanged production, then the
seam, then this record; after the first review of PR #169, supplemental
named pins (again with no production change), an early-rejection refinement
of `mapGroupNotes` with corrected invariant comments, and this record's
revision.

### Baseline pins (first commit, no production change)

A pin is one SHA-256 per group over canonical lines, in case order, with the
outcome counts. A line is `index|source|operation|outcome`. Texts use a
fixed field order and own properties only (an own `undefined` is written; an
absent key is not; unexpected own keys are written too). A kind-bearing value
is written with its actual stored kind. Agreement of every input and every
accepted result with `classifyContour` is asserted separately, never folded
into the text. Where a pin has several groups, `total` holds every count and
the SHA-256 of the `group digest` pairs; each line carries its case index, so
the group digests already pin the order across groups. Helpers:
`src/editor/domain/outcome-digest-test-support.ts` (Web Crypto; no new
dependency).

**Deletion** (`deletion-normalization.test.ts`, new `describe`). The
existing generator unchanged: `buildInventory()` in loop order, then
`deletionIds` in order, 143,909 cases. In the same test, for every case, the
frozen pre-CN-1b reference's line equals production's line: 143,909 of
143,909 agree, so the constants are certified by the oracle in the commit
that introduces them. Beside the digest: inputs are deep-frozen; every input
and every normalized result has its stored kind equal to `classifyContour`;
a normalized result keeps the neume ID, has exactly the own keys `id`, `kind`
and `notes`, is valid, keeps the surviving note objects in order, and does
not reduce a directional figure to a repeated-note one (checked from
signatures); a Punctum deletion, and only it, removes the neume; an absent ID
never changes the neume. The transition table, named policy cases,
differential and the 134 malformed comparisons are unchanged.

| Source variant                      | Unchanged | Removed | Normalized | SHA-256                                                            |
| ----------------------------------- | --------- | ------- | ---------- | ------------------------------------------------------------------ |
| `bistropha/2`                       | 71        | —       | 142        | `f5fe270afcc45fd46f0a2711816dacc5e12ee46f3210d2c139932b4c65374405` |
| `climacus-resupinus/4`              | 932       | —       | 3,378      | `1f27b7e4bb4ad6e1986dcd27fbf9dc8fa1bca771ea5dc89cedbfd3c4ca37ce3c` |
| `climacus/3`                        | 873       | —       | 2,619      | `8f3cb3d84bcf2598c9a5d4d5ceb0ab8a674794a2404fb06a74c1401619962c69` |
| `climacus/4`                        | 582       | —       | 2,328      | `3b2a8170eefdf465b28cbcf33ba6d96ac4fb12fed8b4756b75e63acb7cceea33` |
| `climacus/5`                        | 2,090     | —       | 10,450     | `3ded996c1e6c0848673f97acbd82dcd1c86037a6312751672b52dd30336531fc` |
| `clivis/2`                          | 468       | —       | 936        | `11a2a24e9929a67ce2f1d1c0048139dc67f4aaa8f6f48809ae6e26b766df32b8` |
| `clivis/2~diminutive`               | 90        | —       | 180        | `3d53c3aa608344741833512bf1570eda1611258b753afba44e3d4b5f0c73b825` |
| `pes-subpunctis/4`                  | 932       | —       | 3,378      | `9971c0101ee80b0bb744cc653b69adfabf29d854cd52c69885540c5e8837bbb1` |
| `pes-subpunctis/5`                  | 8,640     | —       | 30,492     | `dcb2c3b8e8018e29a88902f272005d46748a0d177656de062efad731e7e346d6` |
| `podatus/2`                         | 1,404     | —       | 1,404      | `effd826fea8a2bd746a137782aa30a8d2e079007f792703fd6741155ddd83269` |
| `podatus/2~augmentative-descending` | 90        | —       | 180        | `54c1bbee2bdbeb5b67efdaca58a312b298bd30325a2864363c24c560ec06d259` |
| `podatus/2~diminutive`              | 90        | —       | 180        | `136441de9c8f8e975c2b298ef15d9aed0fa089fc6e4ef1dbf8c0e323d2b05a86` |
| `porrectus-flexus/4`                | 3,154     | —       | 5,676      | `6fdd2eda2a27fa540432e408e96ec159dc13639f21f84216a450344b338bf03e` |
| `porrectus/3`                       | 4,176     | —       | 7,668      | `b71f77593c9cefb3ec74c19bab9459181231d0f37e6faca6e475fcd7514b28f7` |
| `punctum/1`                         | 138       | 138     | —          | `9611f07d33052dfbec4fedec60b73c57e74dfc83d4d1c5c68bcfe2e62fef7165` |
| `scandicus-flexus/4`                | 932       | —       | 3,378      | `5efe8760c9e5ee7cc46eab8efe274354f38be754a6a9a3b6c24a8fa9d7fed49b` |
| `scandicus/3`                       | 2,619     | —       | 4,365      | `2ee938fbcf080b2362bba6c227e01414123bfbe20d727b35be7a10ab1b1ab77b` |
| `scandicus/4`                       | 582       | —       | 2,328      | `b2eaed393faeace7c6efd9280b59fb3817397902b76c56323e7c9f7598313027` |
| `scandicus/5`                       | 2,090     | —       | 10,450     | `8d686f33e9706dd1674afdc979ea3230d8d9f7d1a77cbb328a60e98387c47a45` |
| `torculus-resupinus/4`              | 4,178     | —       | 7,212      | `3bc8b9040536ea70fee9c00045ccdb41eab45d6a9a71a7e0eb7bc5c85343b2c6` |
| `torculus/3`                        | 4,176     | —       | 7,668      | `87182a8416b2254316c9adb211c97990a64062beeadd137040448401fa3f6efc` |
| `tristropha/3`                      | 263       | —       | 789        | `b879cf6ea4a54fae61ef8d27fce84402121d98475f58ab83b12a70344e6e7b28` |
| **total**                           | 38,570    | 138     | 105,201    | `f57052a96d00b26341e9431933ad29b1ab14cebdc38097821d8922c48a0ded1e` |

**Command families** (`commands/command-family-pins.test.ts`). Sources: the
CN-2 T1 unmarked sources (1,883) and T2 marked variants (553), 2,436 in all,
each alone in a deep-frozen document. As in the CN-2 sweeps, the unmarked T2
variant of 10 signature realizations is also a T1 source (2,426 distinct
texts); a case is identified by its index and source, so the overlap is kept.
`unchanged` means the same document reference. Beside the pins: every
accepted result's neumes are valid with stored kind equal to
`classifyContour`, no accepted edit returns an equal copy, and every pasted
neume moves by exactly the shift.

| Family pin  | Cases                                                                                                                                                                                                             |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Move note   | Every note (9,279) × −1, +1                                                                                                                                                                                       |
| Move neume  | Every neume × −1, +1, +7, ±(2^53 + 16); the last two make every sum unsafe for the T1/T2 window `[-4, 10]` (asserted)                                                                                             |
| Form        | Every note × virga, inclinatum, quilisma, default                                                                                                                                                                 |
| Modifiers   | Every note × mora, episema, vertical episema, each on and off; every neume × all 7 mora scopes; `allowsNotePatch` for every note × the patches the controls issue (each form, episema, vertical episema) and mora |
| Liquescence | Every neume × diminutive, augmentative-descending, ordinary; each accepted value then cleared                                                                                                                     |
| Entry       | Every palette tool (22) × the forms its tool offers (26 tool/form pairs) × 7 reference pitches (the CN-1b window) × start, middle and end of a two-neume document                                                 |
| Paste       | Every source copied alone (neume selection), pasted into an empty document whose clef shifts it by −7, 0, +7                                                                                                      |

| Family (group)                | Cases   | Outcomes                                                         | SHA-256                                                            |
| ----------------------------- | ------- | ---------------------------------------------------------------- | ------------------------------------------------------------------ |
| move-note                     | 18,558  | changed 14,972, unchanged 3,586                                  | `50b3ad643d910a1b4fbcfac6b0774eaec712aac59a6a586e8d0eb3f391fb2b0c` |
| move-neume                    | 12,180  | changed 7,308, unchanged 4,872                                   | `8e3ec1ccb815c6738e6275d24e3366983c769dbda31fea02e3b9a31d00f4484d` |
| form                          | 37,116  | changed 234, unchanged 36,882                                    | `66a49c86b41652cf2483bd232ae9b33286a7b3c00d6f78e5651b86421998d740` |
| modifiers (allows-note-patch) | 55,674  | allowed 21,423, refused 34,251                                   | `f75ee8afd5452d4991daf1d896d13bccfac405d48265cc4d425d6b9a978e225a` |
| modifiers                     | 55,674  | changed 21,139, unchanged 34,535                                 | `d7b233a800f1659c3318428ec72b6343d4d9999023e71abb1fb36ac01462eec7` |
| modifiers (mora-scope)        | 17,052  | unchanged 13,993, changed 3,059                                  | `d367294ab0d5827d8effdf7965575404e7f3d14c1de19c13b611ad30a6529ff0` |
| modifiers (total)             | 128,400 | changed 24,198, unchanged 48,528, allowed 21,423, refused 34,251 | `394543cb1429f4084a13be933f3abb78647483d46c4f7640391676ee4281cda3` |
| liquescence                   | 7,395   | unchanged 7,221, changed 174                                     | `84f4236af925351473834e5f72f9a02b4b24b9cbf31d54b5a90ebd40b0103608` |
| entry                         | 546     | changed 546                                                      | `3d407cf6a3db7e9ed41761de710bae6c74b3f55eda32fbf1227a9252c155a8e7` |
| paste                         | 7,308   | pasted 7,308                                                     | `a4aff12d39f6ff9349c5129160f4670c01cb179bde9e19372c36445261ce6171` |

CN-2 is not pinned again (T1–T6, the 2,247 inverse checks and
`bundledOutcomes` already pin it per case).

**Finding a changed case.** Each pin test prints the lines of one group when
`OUTCOME_LINES` names it (`all` for every group). Run it at the pinned
revision and at the failing one and diff:

```sh
OUTCOME_LINES='podatus/2' npx vitest run src/editor/domain/deletion-normalization.test.ts -t CN-3a.1 --reporter=verbose > a.txt
OUTCOME_LINES=move-note npx vitest run src/editor/commands/command-family-pins.test.ts --reporter=verbose > b.txt
```

**Sensitivity check** (not committed). Replacing `mapNeumeNotes` in
`moveNoteVertically` with `neumeOfContour`, the silent reclassification that
CN-3a.2 must not introduce, changed the move-note pin: 150 previously
rejected moves were accepted (14,972 → 15,122 changed) and the digest
differed. The file was restored.

### Supplemental named baseline (review revision, no production change)

`commands/command-supplemental-pins.test.ts`: 33 named, migration-sensitive
cases outside the primary inventories, which are unchanged. Each case
asserts its full expected result directly (the affected neume with every
authored field, or the exact accidental entities, or the same document
reference for a rejection); every accepted result's neumes are valid, agree
with `classifyContour`, and the document round-trips at v10. All three
source documents (three liquescent figures with marks; two B signs, one with
an explicit anchor; a one-Punctum document) are deep-frozen and persist at
v10. One pin over the named lines, group `supplemental`: 18 changed, 15
unchanged, SHA-256
`6e472940b9fb82da79c0db73370490b27234f92bd1a290c9b7d8ef6a87a07119`.

| Area                               | Cases and baseline outcome                                                                                                                                                                                                                                                                                          |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Liquescent movement (7)            | Epiphonus and cephalicus widened, augmentative pes narrowed, epiphonus neume +2 and cephalicus neume −7: accepted with appearance, mora and episema kept. Epiphonus note into a unison, cephalicus neume by 2^53 + 16: rejected                                                                                     |
| Liquescent forms and modifiers (7) | First-note quilisma (D8), second-note mora (D7), second-note vertical episema, mora scope `both`: rejected. First-note episema added, first-note episema removed, mora scope `none`: accepted, appearance kept. No form can be added to a liquescent figure under the current rules, so forms have only a rejection |
| Liquescent paste (1)               | Augmentative pes copied alone and pasted: new IDs, positions and `augmentative-descending` kept                                                                                                                                                                                                                     |
| Accidentals: moves (5)             | Flat owner moved off B or its neume moved a step: that sign removed, the other kept. Another note of the owner neume, the anchor note, or the owner neume an octave: both signs kept, the same `accidentals` array                                                                                                  |
| Accidentals: paste (2)             | A range with both signs: both pasted with remapped owner and anchor IDs. The owner neume alone: its sign in default placement                                                                                                                                                                                       |
| Intent-bearing insertion (4)       | `insertPodatus` over descending notes, `insertNeume` Clivis over ascending notes, Torculus over a Scandicus contour: rejected, never reclassified. A correct Clivis: accepted (control)                                                                                                                             |
| Rejected palette entry (7)         | Podatus and epiphonus tools with descending pitches, a quilisma on the Punctum tool, Pes subtripunctis with three note IDs, an existing neume ID, an unknown boundary: same document. Podatus tool with quilisma and rising pitches: accepted (control)                                                             |

Existing named regressions that already assert complete outcomes are kept
and referenced, not duplicated: liquescent moves and inversion in
`domain/liquescence.test.ts` ("keeps liquescence through note and neume
moves; rejects inversion"), sign owner loss and anchor restoration on moves
and deletion in `domain/accidentals.test.ts`, and paste placement in
`commands/musical-passage-clipboard.test.ts`.

### Seam (second commit)

`domain/chant-document.ts`: `GroupNotes` (readonly bounded tuple union),
`groupNotes`, `NoteGroup` with readonly `id`, `notes`, `liquescence` and
`readonly kind?: never`. `domain/neume.ts`: `neumeFigure`, `groupOfFigure`,
`validateGroup`, `figureAs`, `mapGroupNotes`, `withAppearance`, and the types
`GroupRejection` and `GroupValidation`. No production call site uses them.
`NoteGroup.liquescence` is typed with the `PodatusLiquescence |
ClivisLiquescence` union, the same as `NeumeLiquescence`, so that
`liquescence.ts` is not touched; moving the alias is left to the switch.
`mapNeumeNotes`, `neumeOfContour` and the command-local `withLiquescence` are
unchanged.

Tuple ownership: `groupOfFigure` and `mapGroupNotes` copy by length through
one private helper; `neumeFigure` builds through the existing private
`neumeOfKind`. Note objects are neither copied nor frozen. No production code
in the seam uses a cast, a non-null assertion or `any`.

The helper, and so `groupOfFigure`, is total only over tuples that satisfy
the bounded-tuple invariant (one to five slots). Readonly `GroupNotes`
prevents mutation through the group's own view, and fresh tuples prevent the
conversions from creating a mutable alias, but neither makes every runtime
length impossible: a figure's mutable tuple can be grown or emptied with
`push` or `pop` without a cast. Such a tuple makes the helper throw its
`RangeError`, which a named test asserts for a six-note Scandicus and an
emptied Punctum.

`mapGroupNotes` returns `null` for a group with no figure (an unsupported
contour or a missing slot) before it calls the mapper; for a supported group
it calls the mapper once per note, in order, and returns a candidate that
the caller must pass to `validateGroup`. Named tests assert both, and the
sparse sweep asserts that the mapper is never called for any of the 171
sparse sources × 14 kinds.

`domain/note-group.test.ts`, over every dense note list of the T1 sources and
their T2 variants (2,436 lists) × four appearances (absent, own `undefined`,
diminutive, augmentative-descending) × all 14 kinds, built with the existing
figure-level `uncheckedNeume`; `isValidNeume` is the oracle:

| Contract                                                               | Cases                        | Result                                                                                                                                              |
| ---------------------------------------------------------------------- | ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2. `isValidNeume(f) === (figureAs(f.kind, groupOfFigure(f)) !== null)` | 136,416 figures              | 0 disagreements; 2,523 valid (each list once with no appearance, and 87 liquescent figures)                                                         |
| 1. `validateGroup` accepts exactly the kind `isValidNeume` accepts     | 9,744 groups, built directly | 0 failures; 2,523 accepted, 7,221 `authored-notation`. `unsupported-contour` exactly when no kind accepts the bare positions (none in T1/T2; named) |
| 3. Round trips                                                         | 2,523 valid figures          | `neumeFigure(groupOfFigure(f))` has the same text (every own field), kind and note objects; `groupOfFigure(validateGroup(g).figure)` equals `g`     |

**Coverage of the generated sweep.** The 2,436 lists all have supported
contours. The sweep therefore establishes stored-kind agreement across all
14 kinds (each list is a wrong kind for 13 of them) and group validity over
the chosen appearances and marked-note combinations, but its group-validity
part never reaches `unsupported-contour`. Unsupported contours are covered by
named cases here and by the exhaustive CN-1a classifier suite
(`classify-contour.test.ts`, every signature of one to five notes), which is
not duplicated.

Named cases: the descending Podatus (`isValidNeume` false; `validateGroup`
gives the Clivis; `figureAs('podatus', …)` is `null`; `figureAs('clivis', …)`
is the Clivis over the same notes); unsupported contour versus authored
notation; an appearance the figure cannot carry; own, absent and own
`undefined` liquescence (the last rejected, never an omitted appearance);
`withAppearance` per kind; `mapGroupNotes` (fresh tuple, appearance kept,
`null` on reclassification, `null` without calling the mapper for an
unsupported or sparse source, map order, a candidate that `validateGroup`
rejects); the invariant error for mutated figure tuples; `groupNotes` lengths and holes. Ownership: distinct tuples on both
sides, the same note objects, growing a figure's tuple after conversion
leaves the group unchanged (and the reverse), deep-frozen inputs accepted and
unchanged.

Sparse arrays, outside the dense claim (issue #163 unchanged): all 171
incomplete arrays of 1–5 slots × 14 kinds. `isValidNeume` accepts 14 and
throws on 18, as `classify-contour.test.ts` pins; `groupNotes` returns `null`
for all, the seam rejects all as `unsupported-contour` without throwing, and
`mapGroupNotes` returns `null` for all without calling its mapper.

Type tests, compiled by `tsc -b` under the application's own settings: each
of the 14 figure interfaces and `Neume` does not extend `NoteGroup`;
`NoteGroup` does not extend `Neume`; `push`, `pop`, `splice`, index
assignment and property assignment are errors; six and zero notes are not a
`GroupNotes`; an unknown appearance is an error. Recorded as a known limit,
not a guarantee: `kind: undefined` type-checks. Check: renaming the `kind`
member made `tsc` report 16 errors (the 15 `not.toExtend` checks and the
known-limit literal); restored.

### Verification

**Review revision.** Focused runs: the seam suite (18 tests), the
supplemental pins (35 tests), the primary family pins and the deletion
digest, whose 33 previously pinned digests and counts are unchanged (the
two pin files are untouched by the revision). Standard gate at the revised
head: `format:check`, `lint`, `test` (132 files, 2,975 tests), `build` and
`git diff --check` pass. Production bundle: still byte-identical to the
base. The revision changes only the unused seam, tests and documentation, so
the earlier Playwright and geometry runs below, accepted in review, were not
repeated.

At the first PR head (`a9a3552`): `format:check`, `lint`, `test` (131 files, 2,938 tests;
base 129 and 2,913), `build` and `git diff --check` pass. The CN-1a, CN-1b
and CN-2 suites pass unchanged. Full Playwright (Chromium and Firefox): 1,212
passed, 6 skipped (Chromium-only cases skipped in Firefox, as at the base).
Geometry baseline against the base: 295,090 cases each side, identical per
kind, 0 baseline-only, 0 candidate-only, 0 changed, exit 0. Production bundle
(`vite build`) at the base and the head: byte-identical (all four files,
SHA-256), as expected for an unused seam.

**Runtime** (isolated, test time): deletion digest 0.85 s, command families
0.78 s in all (modifiers 0.36 s), seam contracts 0.36 s. Full suite wall time
22.9 s at the base, 23.1 s at the head. Hosted runners were about 3.5 times
slower than local runs for CN-2, so the digest was brought under Vitest's
default 5 s timeout (about 3 s expected there) without raising it: each source text is written once,
frozen notes' texts are cached, and the inventory is built at collection,
as the CN-1b differential already does.

### Limits of the CN-3a.1 evidence

These bounds of the primary inventories were accepted in review; the
supplemental named baseline covers representative cases of each.

- Family documents carry no accidentals, so the accidental part of every
  primary family line is empty.
- The T1/T2 sources have no liquescence, so liquescent figures enter the
  primary pins only through the liquescence family (set, then cleared).
- Primary entry placements are each tool's own entry pitches, so no primary
  entry case is rejected. Insertion of notes that do not form the inserted
  kind is also asserted for Climacus and Porrectus
  (`commands/climacus-porrectus.test.ts`) and the repeated-note kinds
  (`domain/repeated-notes.test.ts`).

## CN-3a.2: explicit figure-preserving mapping

Branch `feat/cn-3a2-figure-mapping`, base
`3accee3c5e852f196974acf28d8d9bac30246aa9` (the CN-3a.1 merge, PR #169).
The [CN-3 plan](../../plans/cn-3-kind-less-representation.md) states the
checkpoint (sections 6 and 8, a.2) and the approved refinement O12
(section 13). `ChantDocument` still stores `Neume`; persistence, the stored
kind, `classifyContour`, `isValidNeume`, deletion, CN-2 construction,
entry and liquescence construction are unchanged. ADR 0029 stays Proposed.

### Stop and refinement

The plan's first form, `mapGroupNotes` + `validateGroup`, agreed with the
old path on every valid source, but five existing tests failed. They move
figures whose stored kind does not fit their notes (a reversed Podatus or
Clivis), which no valid document holds: the old path rejected them, while
`validateGroup` validated the classified Clivis and so reclassified them.
The work stopped before any production commit. The owner approved Option 1
(O12): while figures are stored, the mapping paths also keep the declared
kind through `figureAs(neume.kind, mapped)`, and the clipboard template
keeps its kind until CN-3d. The five tests are unchanged and pass.

### Consumer inventory (revalidated at the base)

Every direct `mapNeumeNotes` caller, and every caller of those paths. No
other production code called `mapNeumeNotes`.

| Consumer (callers)                                                        | Before                                                     | After (O12)                                                                                                 | Rejection and no-op                                                                                                      | Identity and appearance                                         | Accidentals and pitch context                                                       |
| ------------------------------------------------------------------------- | ---------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `moveNoteVertically` (editor, `moveNoteVerticallyResult`)                 | `mapNeumeNotes` keeps the stored kind, then `isValidNeume` | `mapGroupNotes(groupOfFigure(n))`, `figureAs(n.kind, …)`                                                    | Unknown note, unsafe position, a change of figure or invalid marks: the same document                                    | New neume object, other notes the same objects; appearance kept | `reconcileAccidentalsResult` unchanged (owner loss, canonical owner, anchor repair) |
| `moveNeumeVertically`, `transposeNeume` (editor)                          | `mapNeumeNotes`, with a `?? neume` fallback                | `transposeNeume` → `figureAs` result or `null`; no fallback                                                 | `null`, then unsafe positions: the same document; non-integer delta throws, zero is a no-op, as before                   | All notes new objects, IDs kept; appearance kept                | `reconcileAccidentalsResult` unchanged                                              |
| Clef change, `preserveClefMelodyResult` (`updateClef`, clef transactions) | `transposeNeume` per neume after the safe-integer check    | The same; a `null` returns `overflow` for the whole passage                                                 | `invalid-candidate`, `overflow`, `accidental-preservation` as before; `null` is unreachable after the safe-integer check | Untranslated neumes keep their reference                        | Strict sign preservation (ADR 0021) unchanged                                       |
| `updateNoteForm`, `updateNoteModifiers`, `updateMoraScope` (editor)       | `mapNeumeNotes`, then `isValidNeume`                       | `mapGroupNotes`, `figureAs(n.kind, …)`                                                                      | Equal value, unknown target or a rejected mark: the same document                                                        | As move note                                                    | Positions unchanged; no reconciliation, as before                                   |
| `allowsNotePatch` (note toolbar, editor)                                  | `mapNeumeNotes`, then `isValidNeume`                       | `mapGroupNotes`, `figureAs(n.kind, …)`                                                                      | A boolean                                                                                                                | Not applicable                                                  | Not applicable                                                                      |
| `copyMusicalPassage` (editor session)                                     | `mapNeumeNotes` blanking note IDs; no validation           | `mapGroupNotes`, `figureAs(n.kind, …)`; template stays `Neume`                                              | `invalid-source` (now also for a figure whose kind does not fit its notes)                                               | Transient candidate with blank IDs, appearance and marks kept   | Pitches and signs captured as before                                                |
| `pasteMusicalPassage` (editor session)                                    | `mapNeumeNotes` over `template`, then `isValidNeume`       | Every slot's position checked first; `mapGroupNotes(groupOfFigure(template))`, `figureAs(template.kind, …)` | `unsafe-pitch` first, then `invalid-music`; other rejections unchanged                                                   | IDs allocated in the same order: neume, then its notes          | Signs and placement remapped as before; reconciliation unchanged                    |

Not migrated (other milestones): entry and `insertNeume` (CN-3a.3),
liquescence construction (CN-3a.3), deletion and the CN-2 commands
(CN-3a.4).

### Direct differential

`domain/figure-mapping-differential.test.ts`. The reference side is the
pre-CN-3a.2 production path, `mapNeumeNotes` + `isValidNeume`; the
candidate is the migrated path, `groupOfFigure` + `mapGroupNotes` +
`figureAs(source.kind, …)`. Each mapping's target notes are precomputed, so
both sides receive the same objects. Per case it compares acceptance, kind
(and agreement with the source kind), neume ID, ordered note objects (by
reference), own fields, canonical text, and the order and number of mapper
calls. The candidate never shares the source tuple.

Sources: the 2,436 CN-3a.1 T1/T2 sources and the 87 Podatus and Clivis
sources with each appearance they can validly carry (2,523, all valid and
deep-frozen).

| Family            | Cases       | Accepted    | Rejected: figure changed | Rejected: notation | Disagreements |
| ----------------- | ----------- | ----------- | ------------------------ | ------------------ | ------------- |
| Move note (±1)    | 18,906      | 15,260      | 3,646                    | 0                  | 0             |
| Transpose (5 Δ)   | 12,615      | 10,233      | 2,382                    | 0                  | 0             |
| Form (4)          | 37,812      | 9,687       | 0                        | 28,125             | 0             |
| Modifiers (6)     | 56,718      | 49,759      | 0                        | 6,959              | 0             |
| Mora scope (7)    | 17,661      | 6,289       | 0                        | 11,372             | 0             |
| `allowsNotePatch` | 56,718      | 21,684      | 0                        | 35,034             | 0             |
| Copy              | 2,523       | 2,523       | 0                        | 0                  | 0             |
| Paste (−7, 0, +7) | 7,569       | 7,569       | 0                        | 0                  | 0             |
| **Total**         | **210,522** | **123,004** | **6,028**                | **81,490**         | **0**         |

The transposition deltas are −1, +1, +7 and ±(2^53 + 16). Of the 5,046
unsafe cases, 2,382 lose the figure and both sides reject; both accept the
other 2,664 at the helper level, and the command's safe-integer check
rejects them. The counts are asserted. Sensitivity check: making
`mapGroupNotes` reclassify failed the move-note and transposition families;
restored. Runtime about 0.85 s.

**Retired in CN-3a.4** (`6e94df0`), with `mapNeumeNotes`, as the plan
specifies (section 8, a.2). It last ran on `453897b`, where all 12 of its
tests passed with the counts above; the source stays in Git history, and the
family pins carry the evidence from then on.

### Malformed-input differences (outside the valid domain)

Named tests, separate from the differential. Each input violates the
valid-document invariant that a stored kind is the classification of its
notes (CN-1a; the native reader rejects any other) or the kind's tuple
shape. Each test asserts the old outcome through the old helper path; each
was also run against the base production code, where it failed exactly at
its new-behaviour assertion.

| Input                                                                       | Before                                        | After                                                     | Status                                  |
| --------------------------------------------------------------------------- | --------------------------------------------- | --------------------------------------------------------- | --------------------------------------- |
| Podatus stored over a unison `[3, 3]`, second note +1 (`move-note.test.ts`) | Accepted: a "repaired" Podatus `[3, 4]`       | Rejected, the same document                               | Accepted (O12)                          |
| Torculus stored over `[0, 2, 2]` (no figure), third note −1                 | Accepted: a "repaired" Torculus `[0, 2, 1]`   | Rejected, the same document                               | Accepted (O12)                          |
| Reversed Podatus or Clivis, any move (five existing tests)                  | Rejected, the same document                   | Rejected, the same document                               | Unchanged                               |
| Copy of a descending Podatus (`musical-passage-clipboard.test.ts`)          | Copied; its paste rejected as `invalid-music` | Copy rejected as `invalid-source`; never pasted           | Accepted (O13, PR #170 review)          |
| Pasted template whose notes or pitches do not form its kind                 | `invalid-music`                               | `invalid-music`                                           | Unchanged                               |
| Two-note Punctum, any mapping (differential, out-of-domain test)            | Accepted: truncated to its first note         | Rejected                                                  | Accepted (O13, PR #170 review)          |
| Own field outside the figure's shape (differential, out-of-domain test)     | Kept by the spread for some kinds             | Not carried: exactly `{ id, kind, notes }` and appearance | Accepted (O13); unsupported fields only |

The three dispositions marked O13 were accepted in the independent review of
PR #170, outside the valid-document equivalence contract. The approval of
unsupported neume-level fields covers only fields outside the current
semantic contract: all supported authored information stays preserved, and
a future authored field must enter the conversion contracts when it is
introduced.

### Transposition and clef changes

`transposeNeume` returns `figureAs`'s figure or `null`, never the
untransposed neume. Named tests (`move-neume.test.ts`): a liquescent figure
keeps its kind, appearance, mora and note IDs over a fresh tuple; an inexact
sum that collapses a Podatus into a unison (+2^54) gives `null`, and
`moveNeumeVertically` returns the same document; an unsafe sum that keeps
the contour is returned and rejected by the command's safe-integer check.
`preserveClefMelodyResult` checks every note's sum before translating; a
`null` would return `overflow` for the whole passage. Named test
(`clef-changes.test.ts`): a passage with a translatable neume and an unsafe
one is rejected as `overflow`, `updateClef` returns the same document, and
the same passage in range is translated whole. The clef-change,
update-clef, clef-review-boundary and clef-transaction suites are
unchanged and pass. No previously accepted valid operation is rejected.

### Pins

Unchanged, with no diff to the pin files or the support module since the
base: the 143,909-case deletion digest and its frozen-reference
certification, the primary family pins (move note, move neume, form,
modifiers, mora scope, `allowsNotePatch`, liquescence, entry, paste), and
the 33 supplemental cases (`6e472940…`). They now pin the migrated commands
against values established on the old ones.

### Verification

At the final head: `format:check`, `lint`, `test` (133 files, 2,996 tests; base 132 and 2,975), `build` and
`git diff --check` pass. Full Playwright (Chromium and Firefox):
1,212 passed, 6 skipped (the Chromium-only cases under Firefox, as at the base). Geometry baseline against the base: 295,090 cases each
side, identical per kind, 0 baseline-only, 0 candidate-only, 0 changed,
exit 0. The bundle changes, as expected when production callers change.
Hosted CI is recorded in the PR.

### Limits of the CN-3a.2 evidence

- The differential covers valid sources only; malformed inputs are named
  cases with no equivalence claim.
- The clef change's `null` branch is unreachable after its safe-integer
  check, so it is asserted by construction and through `transposeNeume`,
  not by a reachable clef case.

## CN-3a.3: intent-bearing constructors

Branch `feat/cn-3a3-intent-constructors`, base
`df0961caed6628db2252d65cd334422097a5ff2c` (the CN-3a.2 merge, PR #170).
The [CN-3 plan](../../plans/cn-3-kind-less-representation.md) states the
checkpoint (sections 6 and 8, a.3) and O13. `ChantDocument` still stores
`Neume`, and the clipboard template is still a `Neume`. Deletion, the CN-2
commands, the mapping paths, `mapNeumeNotes`, `neumeOfContour`,
`classifyContour`, `isValidNeume`, persistence and ADR 0029 (Proposed) are
unchanged.

The PR holds three distinct parts:

1. **The approved CN-3a.3 migration** (`1622f35`, sections below up to the
   malformed-input differences).
2. **A corrective CN-3a.2 commit** (`628d1f1`): out-of-range tuples are
   rejected before conversion again.
3. **A graphical-entry cardinality guard** (`0d9fc85`), from the
   investigation the review requested.

### Construction inventory (revalidated at the base)

| Producer (callers)                                                     | Intent comes from                                         | Before                                                                                     | After                                                                                                                                                              | Unchanged command policy                                                                                                                                                                 |
| ---------------------------------------------------------------------- | --------------------------------------------------------- | ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `insertNeume` (entry; the typed wrappers)                              | The caller's figure kind                                  | `hasValidDivisions`, then `isValidNeume(neume)`                                            | `hasValidDivisions`, then a one-to-five length check and `figureAs(neume.kind, groupOfFigure(neume))`; the caller's object is stored, as before                    | Boundary resolution, ID uniqueness (neume and notes against every semantic and division ID), score-order reanchoring, `reconcileAccidentals ?? document`; the same document on rejection |
| `insertPunctum` … `insertPorrectus`, `insertTwoNoteNeume` (8 wrappers) | Their typed figure parameter                              | Delegate to `insertNeume`                                                                  | Unchanged; they delegate to the migrated `insertNeume`. Entry was their only production caller and now calls `insertNeume` directly                                | Types unchanged                                                                                                                                                                          |
| `insertEditorNeume` (editor session placement and toolbar)             | The palette tool: `semanticNeumeKind`, `entryLiquescence` | 22-way switch of typed literals or bounded-tuple builders, then a wrapper or `insertNeume` | Too few IDs: no-op; one group (`groupNotes` over `entryAppearance`, supplied IDs, `staffPosition`); `figureAs(semanticNeumeKind(tool), group)`; then `insertNeume` | Interaction-boundary IDs, never generated; forms from `entryAppearance`; the same document on any rejection                                                                              |
| `updateNeumeLiquescence` (editor)                                      | The stored kind                                           | `isLiquescenceFor`, then the command-local `withLiquescence`, then `isValidNeume`          | `isLiquescenceFor`, a one-to-five length check, the group with the appearance set or omitted, then `figureAs(neume.kind, group)`; `withLiquescence` retired        | Unknown target, unchanged value or invalid result: the same document; IDs, marks, anchors and accidentals untouched                                                                      |

Not migrated: deletion and the CN-2 reclassifying construction (CN-3a.4),
the mapping paths (CN-3a.2, unchanged), the native reader (CN-3b).

### Intended-kind preservation and appearance

Every constructor that carries an intended or stored kind checks it with
`figureAs`; none uses `validateGroup` alone. The supplemental cases still
pin the mismatch rejections (a Podatus over descending notes, a Clivis over
ascending notes, a Torculus over a Scandicus contour, the rejected palette
entries) and the accepted controls; the entry and liquescence family pins
pin every tool, entry form and appearance. `withAppearance` (through
`figureOfKind`) now constructs every appearance; clearing omits the
property, never an own `undefined` (`domain/liquescence.test.ts`, and a new
named round-trip). The updated figure has the same neume ID, note objects
and marks over a fresh tuple; before, the ordinary figure shared the source
tuple (no test or pin observes tuple identity).

### Named cases (`commands/intent-constructors.test.ts`)

- `insertNeume` and `updateNeumeLiquescence` reject an intended figure with
  no notes or six notes and return the same document, without throwing, as
  before. Conversion would throw for these tuples, so the cardinality check
  precedes it (since `628d1f1`, the shared `hasGroupCardinality`).
- `updateNeumeLiquescence` round-trips an appearance over the same note
  objects and marks; a figure whose notes form another figure is rejected.

### Malformed-input differences (accepted, O14)

Found by probing the base and the branch with cast-only inputs. Neither
occurs through any command or the reader. Both are accepted, as are the
fresh notes tuple of a liquescence update (same note objects and authored
information) and the eight typed wrappers staying without a production
caller for now.

| Input                                                                                  | Before (base)                                | After                                                                          |
| -------------------------------------------------------------------------------------- | -------------------------------------------- | ------------------------------------------------------------------------------ |
| `insertNeume` with a sparse candidate (all 798 of 1–5 slots × 14 kinds)                | 788 rejected; 10 threw inside `isValidNeume` | All 798 rejected, none thrown; none was ever accepted                          |
| `insertEditorNeume`, a four- or five-note variant with a non-integer position (a cast) | Inserted the non-integer staff position      | `TypeError` from `staffPosition`, as the one- to three-note tools always threw |

### Corrective CN-3a.2 commit: out-of-range tuples (`628d1f1`)

Accepted with PR #171 (O14), mora scope included. CN-3d reassesses whether
the guards are still needed.

`groupOfFigure` keeps its contract: a tuple outside one to five slots throws
a `RangeError`. A stored figure's tuple is mutable, so ordinary array
methods (`push`, `splice`) leave that range without a cast. Since CN-3a.2,
several commands converted such a figure and threw instead of rejecting.
`hasGroupCardinality` (in `domain/neume.ts`, beside `groupOfFigure`) is
checked before every conversion of a stored or supplied figure; nothing
catches exceptions.

Every production caller of `groupOfFigure`, revalidated:

| Caller                                     | Status before the fix                                                                                  | Restored rejection                                             |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------- |
| `moveNoteVertically`                       | Threw                                                                                                  | The same document (after the existing safe-integer check)      |
| `transposeNeume` → `moveNeumeVertically`   | Threw                                                                                                  | `null` → the same document                                     |
| `transposeNeume` → clef changes            | Protected: `preserveClefMelodyResult` rejects an invalid neume first (`invalid-candidate`)             | Unchanged; also `null` from `transposeNeume`                   |
| `updateNoteForm`, `updateNoteModifiers`    | Threw                                                                                                  | The same document                                              |
| `updateMoraScope`                          | Threw for scopes its `moraChoices` offers regardless of size (`final`; `first`/`second`/`both`/`sole`) | The same document                                              |
| `allowsNotePatch`                          | Threw                                                                                                  | `false`                                                        |
| `copyMusicalPassage`                       | Threw                                                                                                  | `invalid-source`                                               |
| `pasteMusicalPassage` (a crafted template) | Threw                                                                                                  | `unsafe-pitch` for any unsafe slot first, then `invalid-music` |
| `insertNeume`, `updateNeumeLiquescence`    | Protected by CN-3a.3's inline checks, now the shared predicate                                         | The same document                                              |

Evidence: one probe over every path, for empty and six-note Scandicus, Pes
subpunctis, Torculus resupinus, Podatus and Punctum figures, run at
`3accee3` (before CN-3a.2), `3da8c2e` (the regression) and the fix; and the
named tests (`commands/group-cardinality.test.ts`, 40 cases), run at all
three.

- **Kinds whose old mapping followed the tuple length** (Scandicus, Pes
  subpunctis, the compounds): every path rejected normally at `3accee3`,
  threw at `3da8c2e`, and rejects identically after the fix (the named
  tests fail at `3accee3` only at `transposeNeume(…)` returning the
  untransposed neume, the fallback CN-3a.2 removed).
- **Fixed-arity kinds** (Punctum, Podatus): at `3accee3` a six-note figure
  was truncated and accepted by most editing paths (move note, move neume,
  modifiers, the offered mora scopes and patch availability; a form change
  depended on the kind), copied as a truncated template, and pasted
  truncated (ignoring an unsafe pitch in a dropped slot). An empty one threw
  `TypeError` in move neume and some scopes, was copied, and pasted with
  phantom slots (`unsafe-pitch`). After the fix all reject normally: the
  truncation class accepted in O13, and exceptions become rejections. An
  empty template has no slot, so paste reports `invalid-music`.
- No accidental change, partial edit or partial translation: the named
  tests assert the input document is unchanged.

### Graphical-entry cardinality (`0d9fc85`)

Accepted with PR #171 (O14), including the changed rejection of the
fixed-cardinality tools.

Scandicus, Climacus and Pes subpunctis tools share a semantic kind with
different sizes, and the simplified entry checks only the kind with
`figureAs`. Probe of 20 mismatches (a cast supplies a pitch count other than
the tool's) at the base and the branch:

| Mismatch                                                                 | Base `df0961c`           | Branch before the guard  | With the guard |
| ------------------------------------------------------------------------ | ------------------------ | ------------------------ | -------------- |
| Scandicus or Climacus tool with 4 pitches                                | Truncated to 3, inserted | Inserted a 4-note figure | Rejected       |
| Scandicus-4/5, Climacus-4/5, Pes subbi/subtripunctis with the other size | Inserted the other size  | The same                 | Rejected       |
| Punctum, Podatus, Epiphonus, Torculus, Bistropha with extra pitches      | Truncated, inserted      | Rejected                 | Rejected       |
| A one- to three-note tool with too few pitches                           | `TypeError`              | Rejected                 | Rejected       |
| A four-note compound with 3 or 5 pitches                                 | Rejected                 | Rejected                 | Rejected       |

`insertEditorNeume` now rejects a pitch count other than
`entryNoteCount(tool)` (the existing count derived from the tool's entry
pitches) before building the group. Named tests: 14 mismatches across the
Scandicus, Climacus, Pes subpunctis and fixed tools, and accepted controls
for all eight sized variants with their own entry pitches. Every valid
entry is pinned and unchanged. The mismatches are outside the typed
placement contract (a tool's `staffPositions` tuple has its own length).

### Pins and differential

Unchanged, with no diff to the pin files or the differential since the
base: the deletion digest and its certification, every primary family pin
(entry and liquescence included), the 33 supplemental cases, and the
210,522-case mapping differential.

### Verification

At the first head (`3da8c2e`) and again at the revised head:
`format:check`, `lint`, `test`, `build` and `git diff --check` pass (revised:
135 files, 3,070 tests; base 133 and 2,996). Full Playwright (Chromium and
Firefox), at both heads: 1,212 passed, 6 skipped (the Chromium-only cases under Firefox, as at the base). Geometry baseline against the
base, at both heads: 295,090 cases each side, identical per kind, 0
baseline-only, 0 candidate-only, 0 changed, exit 0. Hosted CI is recorded
in the PR.

## CN-3a.4: reclassifying commands and helper removal

Accepted and merged (PR #172, `dd07acb`, O15). The test-only
`legacyMapNeumeNotes` is a transitional historical reference: CN-3c
reassesses its consumers and CN-3e retires it at the latest.

Branch `feat/cn-3a4-reclassifying-commands`, base
`33cf55e7c9ce5141361301558cd7f6c2ba74e689` (the CN-3a.3 merge, PR #171).
The [CN-3 plan](../../plans/cn-3-kind-less-representation.md) states the
checkpoint (sections 4.1, 6, 7 and 8, a.4); the PR #171 dispositions are O14.
`ChantDocument` still stores `Neume`; the clipboard, native v10,
`classifyContour`, `isValidNeume`, the rule tables and ADR 0029 (Proposed)
are unchanged.

Two commits: `453897b` migrates the producers with both helpers still
present (the differential still runs and passes there), and `6e94df0`
retires the helpers, their test consumers and the differential.

### Helper-consumer inventory (at the base)

| Helper           | Consumer                                                                                                                                                                         | Disposition                                                                                                                                                                    |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `neumeOfContour` | `insertNoteInNeumeResult`, `splitNeumeResult`, `mergeNeumesResult`                                                                                                               | `regroup` (`commands/structural-neume-edit.ts`): `groupNotes`, then `validateGroup`                                                                                            |
| `neumeOfContour` | `domain/neume-of-contour.test.ts`                                                                                                                                                | Renamed `neume-figure-of-notes.test.ts`; its four cases run unchanged against `neumeFigure` over `groupNotes`                                                                  |
| `neumeOfKind`    | `normalizeNeumeAfterNoteDeletion` (private; the other caller of the pair)                                                                                                        | `groupNotes` + `validateGroup`; `neumeOfKind` stays private, used by `figureOfKind`                                                                                            |
| `mapNeumeNotes`  | No production caller since CN-3a.2                                                                                                                                               | Removed                                                                                                                                                                        |
| `mapNeumeNotes`  | `figure-mapping-differential.test.ts`                                                                                                                                            | Retired (above)                                                                                                                                                                |
| `mapNeumeNotes`  | `compound-directional.test.ts` (one case testing the helper itself)                                                                                                              | The same assertions against `mapGroupNotes` + `figureAs`                                                                                                                       |
| `mapNeumeNotes`  | `move-note.test.ts`, `musical-passage-clipboard.test.ts` (the pre-CN-3a.2 path in the CN-3a.2 characterization tests), `liquescence.test.ts` (building pairs over other pitches) | `legacyMapNeumeNotes`, a test-only copy frozen from `33cf55e` (`domain/legacy-map-neume-notes-test-support.ts`, body byte-identical apart from the name); assertions unchanged |

After the change, no production or test code names either helper apart from
that frozen copy and historical comments.

### Construction and policy

- **Deletion.** The sequence is unchanged: `classifyContour` names the
  survivors' kind, the policy decides (no repeated-note result from a
  directional neume, which still reads the stored kind), then the survivors'
  group `{ id, notes }` is built and `validateGroup` decides. The figure
  signature stays until CN-3d.
- **CN-2.** `regroup(id, notes)` returns `unsupported-contour` when the notes
  are no group (none, more than five, a missing slot), as `neumeOfContour`'s
  `null` did, and otherwise `validateGroup`'s result, whose rejection names
  are the CN-2 names. Split keeps its precedence: either part's unsupported
  contour before either part's authored notation. Liquescence stays a
  precondition, and `finalizeStructuralEdit` is untouched.
- For a dense list of one to five notes, the new path calls the same
  `neumeOfKind` with the same notes and `isValidNeume` on the same figure.
  For a dense list outside that range, both paths have no figure (every tuple
  builder returns `null` past five notes).

### Malformed inputs

No new difference. A probe of sparse neumes (a hole at the end, in the
middle, trailing) and six- and seven-note neumes through insert note (at the
end and the start), split (at two boundaries), merge (either side) and
deletion gave identical outcomes at the base and the branch: sparse documents
reject as `invalid-document` before regrouping; the over-long rows give the
same accepted and rejected results; deletion never sees a hole (`filter`
compacts its survivors). The 134 malformed comparisons of the frozen
CN-1b reference, with their 21 recorded differences, run unchanged; none of
the 95 comparisons that CN-3d retires is retired here.

### Pins and suites

Unchanged, with no diff since the base: the deletion digest (143,909 cases)
and its certification by the frozen reference, every primary
command-family pin, the 33 supplemental cases and their digest, and the
CN-2 suites (insert note, split, merge, structural contracts, accidentals
and edit). The test count falls by exactly the differential's 12 tests.

### Verification

At the head: `format:check`, `lint`, `test` (134 files, 3,058 tests; base
135 and 3,070, less the differential's 1 file and 12 tests), `build` and
`git diff --check` pass. `453897b` alone builds and passes 135 files and
3,070 tests. Full Playwright (Chromium and Firefox): 1,212 passed, 6 skipped (the Chromium-only cases under Firefox, as at the base).
Geometry baseline against the base: 295,090 cases each side, identical key sets, 0 baseline-only, 0 candidate-only, 0 changed, exit 0. Hosted CI is recorded
in the PR.

## CN-3b: persistence boundary

Branch `feat/cn-3b-persistence-boundary`, base
`40c0b941aed8adf1787c5fea32e082ab408447cd` (master after the CN-3a.4 merge,
PR #172, `dd07acb`, and PR #173, which added the eleventh bundled example,
_In manus tuas_).
The [CN-3 plan](../../plans/cn-3-kind-less-representation.md) states the
checkpoint (sections 5 and 8, CN-3b). `ChantDocument` still stores
kind-bearing figures; native v10, the clipboard, `classifyContour`,
`isValidNeume`, the rule tables and ADR 0029 (Proposed) are unchanged.

Commits: `6c7a2f6` pins the baseline against unchanged production;
`c6cb822` separates the reader stages; `5c355d1` validates browser
fixtures. The branch was first built on `dd07acb` with ten bundled examples;
when PR #173 landed, it was rebuilt on the current master and the baseline
commit pins the eleventh example's hashes, taken there against unchanged
production. The ten earlier hashes did not change.

### Baseline evidence (`persistence/persistence-baseline-pins.test.ts`)

Pinned before any production change, then unchanged. Sensitivity: changing
one reader message and the output indentation failed the four pins that
cover them.

| Pin                     | Inventory                                                                                                      | Value                                                                                                                                                                                                                                                                                                   |
| ----------------------- | -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Bundled round trip      | 11 examples                                                                                                    | SHA-256 of `encodeDocument(decodeDocument(source))` each                                                                                                                                                                                                                                                |
| Bundled layout          | 11 examples                                                                                                    | SHA-256 of `layoutChant` output under the grapheme measurer of the lyric-spacing tests (10 per grapheme); for CN-3d                                                                                                                                                                                     |
| One fixture per version | v1–v10                                                                                                         | SHA-256 of the decoded JSON and of its v10 encoding; v1–v5, v9 and v10 are committed verification fixtures, v6–v8 add that version's kinds to the v5 fixture                                                                                                                                            |
| Wire inventory          | 2,523 one-neume v10 documents (the 2,436 CN-3a.1 T1/T2 figures and the 87 valid liquescent ones), all accepted | Per-kind counts and the SHA-256 of the encoded bytes                                                                                                                                                                                                                                                    |
| Reader error matrix     | 99 rows                                                                                                        | Exact class and message per failure site: the text and envelope checks, every document, accidental, neume, note, syllable, division and clef-change site, the version gates, every tuple message, stored-kind mismatches per gate, the document-level checks, 13 precedence pairs and 12 draft-v2 cases |
| Writer error matrix     | 20 rows                                                                                                        | Exact class and message for in-memory documents that `encodeDocument` refuses, mismatched kinds and precedence included                                                                                                                                                                                 |

Coverage notes:

- The liquescent candidates are filtered with `isValidNeume`. Of 203
  candidates, 116 combine a liquescent appearance with marks that ADR 0027
  forbids; they are not valid figures. The 87 kept are the CN-3a.1 count.
- Every reader failure is a plain `Error`, except `IncompatibleDraftDocumentError`.
- A stored kind that disagrees with its notes is reported by the first
  failing wire check: the tuple or gate message when the count is wrong
  (for example "Three-note neume requires three notes." for a four-note v7
  Scandicus), the liquescence message for an appearance the kind cannot
  carry, and otherwise "Invalid neume contour, note form or rhythmic
  pattern.".

### Reader and writer stages

- `readDocument(value, version, readNeume)` is the former `validateDocument`
  body. It returns the wire neumes as read and the document mapped by
  `groupFromStored` at each neume's position, so error precedence is
  unchanged; the document-level checks run on the mapped document.
  `validateDocument` keeps its name and meaning, and the draft-v2 check reads
  the wire neumes of its version-1 pass.
- `groupFromStored` rejects a stored kind for which
  `figureAs(kind, groupOfFigure(stored))` fails, with the reader's message.
  The wire reader's `isValidNeume` has already rejected every such entry, so
  this makes the rule explicit without changing an outcome. **Transitional:**
  it returns the stored figure until CN-3d.
- The writer encodes the wire document. **Transitional:** the plan's final
  writer derives the kind by classification before the wire reader runs.
  While figures are stored, that would replace a stored kind that disagrees
  with its notes, and it would change the message for an in-memory tuple of
  the wrong size (the writer matrix pins "Scandicus and Climacus require
  three, four or five notes." for a six-note Scandicus). So the verbatim wire
  reader runs on the in-memory figure first, and the classified kind must
  then equal the stored kind. The writer never normalizes a stored kind.
- Named tests (`persistence/stored-kind-boundary.test.ts`, 11): decode
  rejection per version gate (v1 Clivis over ascending notes; v7 four-note
  Scandicus; v10 augmentative Clivis; three sets of notes stored as another
  figure), encode rejection of three in-memory mismatches, and the accepted
  controls.

### Browser fixtures

**Step 1, report only.** The fixture page temporarily recorded whether
`validateDocument({ accidentals: [], ...document })` accepted each mount,
and the helper logged one line per mount (instrumentation not committed).
All 16 spec files that mount through the page ran in Chromium (368 tests;
no spec is Chromium-skipped, and the fixtures are browser-independent):

| Spec file                           | Tests that mount | Mounts  | Distinct fixtures | Rejected |
| ----------------------------------- | ---------------- | ------- | ----------------- | -------- |
| `clef-confirmation-dialog.spec.ts`  | 13               | 13      | 2                 | 0        |
| `clefs.spec.ts`                     | 16               | 28      | 11                | 0        |
| `contiguous-selection.spec.ts`      | 8                | 8       | 4                 | 0        |
| `continuous-lyrics.spec.ts`         | 33               | 34      | 18                | 0        |
| `css-zoom-toolbars.spec.ts`         | 16               | 48      | 1                 | 0        |
| `division-layout.spec.ts`           | 21               | 21      | 13                | 0        |
| `divisions.spec.ts`                 | 23               | 23      | 2                 | 0        |
| `focus-reveal.spec.ts`              | 3                | 3       | 1                 | 0        |
| `lyric-move.spec.ts`                | 29               | 29      | 3                 | 0        |
| `lyric-spacing.spec.ts`             | 19               | 19      | 6                 | 0        |
| `mid-score-clefs.spec.ts`           | 62               | 134     | 29                | 0        |
| `musical-passage-clipboard.spec.ts` | 8                | 8       | 3                 | 0        |
| `pointer-activation.spec.ts`        | 14               | 14      | 4                 | 0        |
| `pointer-conversion.spec.ts`        | 13               | 14      | 1                 | 0        |
| `vowel-alignment.spec.ts`           | 8                | 9       | 2                 | 0        |
| `word-composition.spec.ts`          | 33               | 33      | 16                | 0        |
| **Total (16 files)**                | **319**          | **438** | **112**           | **0**    |

No fixture failed, so none was meant to be valid and failed, and none is
malformed on purpose. **No unchecked mounting entry point is added.**

**Step 2, enforced.** `mountChantFixture` validates each fixture and mounts
the validated document; the specs keep their kind-bearing fixtures as wire
data. A temporary negative check (not committed) confirmed in Chromium and
Firefox that a Clivis stored over ascending notes throws the reader's
message and mounts nothing, and that the corrected fixture mounts.

### Pins and suites

Unchanged, with no diff since the base: the deletion digest and its
frozen-reference certification with the 134 malformed comparisons, every
command-family and supplemental pin, and the native-document,
browser-document, liquescence persistence, bundled-example and draft-v2
suites. No bundled example file is rewritten.

### Verification

At the head: `format:check`, `lint`, `test` (136 files, 3,082 tests; base 134 and 3,065, plus the 6 baseline pins and the 11 boundary tests), `build` and
`git diff --check` pass. Full Playwright (Chromium and Firefox):
1,212 passed, 6 skipped (the Chromium-only cases under Firefox, as at the base), exit 0. An earlier run on the rebuilt branch, made while
the geometry comparison ran at the same time, had one Firefox timeout
(`contiguous-selection.spec.ts:520`, bundled Kyrie XI, 36.3 s against the
30 s limit; Chromium took 21.2 s in that run). Every test in that run took
about twice its usual time; alone the test passed three times, and the
clean full run above took 17.6 s (Firefox) and 10.8 s (Chromium), against
19.6 s and 11.3 s at the CN-3a.4 base. Geometry baseline against the base: 295,090 cases each side, identical key sets, 0 baseline-only, 0 candidate-only, 0 changed, exit 0. Hosted CI
is recorded in the PR.

## CN-3c: fixtures and test inputs

The [CN-3 plan](../../plans/cn-3-kind-less-representation.md) states the
milestone (section 8, CN-3c). It changes tests only: no production code,
schema, persistence, classification, validity rule, command policy or
engraving. `ChantDocument` still stores kind-bearing figures and ADR 0029
stays Proposed. It lands in three PRs by directory: CN-3c.1 (the
constructors, `domain/` and `persistence/`), CN-3c.2 (`commands/` and the
`legacyMapNeumeNotes` reassessment) and CN-3c.3 (`layout/`, `rendering/`,
`playback/`, `state/`, `interaction/`, the shared `*.test-cases.ts` modules
and the verification fixture modules that tests import).

### Constructors (`domain/neume-test-support.ts`)

| Constructor                                     | Class | Contract                                                                                                                                                                                                                    |
| ----------------------------------------------- | ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `fixtureNeume(kind, id, notes, liquescence?)`   | G     | The named figure, checked with `figureAs`; throws otherwise. Fresh tuple over the given note objects. Checks no IDs                                                                                                         |
| `uncheckedGroup(id, notes, liquescence?)`       | X     | The given notes and array, unchecked, through one documented cast. **Transitional:** stores the notes' classified contour as the kind, and throws for a list with none rather than invent one                               |
| `wireDocument(document)`                        | W     | Every field as it is; each neume as `{ id, kind, notes, liquescence? }` over copied notes, named by its validated figure. Throws for an invalid neume. For historical-version inputs, which `encodeDocument` cannot produce |
| `WireNote`, `WireNeume`, `WireDocument` (types) | W     | Mutable wire shapes, so wire payload edits are typed as wire data rather than as `ChantDocument`                                                                                                                            |

`neume-test-support.test.ts` (11 tests) checks each contract against
literal expectations. A temporary instrumented run of the full suite (not
committed) logged every constructor rejection: only the self-tests' intended
ones occurred, so no migrated test passes because a constructor threw.

Classification rules beyond the plan's table are recorded under "As
implemented (CN-3c)" in the plan.

### CN-3c.1 inventory

Counts are construction sites of kind-bearing values (a helper body counts
once), classified by the subject they feed.

| File                                                                                                   | F       | W      | G      | X      | M      | Notes                                                                                                                                                                                                                                                                      |
| ------------------------------------------------------------------------------------------------------ | ------- | ------ | ------ | ------ | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `domain/accidentals.test.ts`                                                                           | 0       | 0      | 7      | 0      | 0      | Punctum helper, specimen Podatus, repeat/wide/tor Torculi, the reconcile collision (was `as Neume`), the marked Punctum rebuilt instead of mutated in place                                                                                                                |
| `domain/accidentals-review.test.ts`                                                                    | 0       | 0      | 4      | 0      | 0      | Fixture Puncta, reconcile Torculus, Podatus, `MAX_SAFE_INTEGER` Punctum                                                                                                                                                                                                    |
| `domain/pes-subpunctis.test.ts`                                                                        | 4       | 0      | 4      | 0      | 0      | F: contour enumeration, malformed lengths, `group()` into `isValidNeume`, the stored-keys assertion (`group()` stays a figure builder). G: fixture document, entry document (2), `insertNeume` duplicate-ID candidate                                                      |
| `domain/extended-scandicus-climacus.test.ts`                                                           | 2       | 0      | 4      | 0      | 0      | F: enumeration, sparse tuple. G: fixture document, Pes subtripunctis document, entry document (2)                                                                                                                                                                          |
| `domain/compound-directional.test.ts`                                                                  | 10      | 0      | 3      | 0      | 0      | F: `group()` into `isValidNeume` (8), contour cast, the `mapGroupNotes` seam input. G: fixture document, entry document (2)                                                                                                                                                |
| `domain/repeated-notes.test.ts`                                                                        | 1       | 1      | 1      | 2      | 3      | G: `neume()` helper. W: the v6 mutation matrix now edits `wireDocument` output. F: `isValidNeume` over a mora-marked stored copy. X: insertion of the duplicate-ID and virga mutations. M: below                                                                           |
| `domain/neume.test.ts`                                                                                 | 8       | 0      | 7      | 0      | 0      | F: figure helpers into `isValidNeume`, in-place cardinality malformations. G: lookup document (4), deletion inputs (3)                                                                                                                                                     |
| `domain/climacus-porrectus.test.ts`                                                                    | 3       | 0      | 3      | 0      | 0      | F: valid, invalid and runtime-cardinality figures. G: deletion inputs (2), lookup document                                                                                                                                                                                 |
| `domain/liquescence.test.ts`                                                                           | 12      | 0      | 21     | 0      | 0      | F: builders into `isValidNeume`, `raw()` malformations, the mark matrix, appearance names; the two `legacyMapNeumeNotes` figures are explicit spreads. G: every document input via `checked()` or `fixtureNeume`, including the D5 marked pair (was `legacyMapNeumeNotes`) |
| `domain/note-group.test.ts`                                                                            | 18      | 0      | 0      | 0      | 0      | Seam contracts and type tests; unchanged                                                                                                                                                                                                                                   |
| `domain/classify-contour.test.ts`                                                                      | 6       | 0      | 0      | 0      | 0      | Classification oracle; unchanged                                                                                                                                                                                                                                           |
| `domain/deletion-normalization.test.ts`                                                                | 55      | 0      | 0      | 0      | 0      | Frozen CN-1b reference, digest and the 134 malformed comparisons; unchanged (plan 7: no adapter before CN-3d)                                                                                                                                                              |
| `domain/neume-figure-of-notes.test.ts`, `domain/outcome-digest-test-support.ts`, `domain/clef.test.ts` | 0       | 0      | 0      | 0      | 0      | No kind-bearing construction; unchanged                                                                                                                                                                                                                                    |
| `persistence/native-document.test.ts`                                                                  | 0       | 11     | 0      | 0      | 0      | 9 untyped wire literals unchanged. The specimen and blank document serialized into v1 envelopes now go through `wireDocument`, and the 21-row malformed matrix edits `WireDocument` values                                                                                 |
| `persistence/liquescence.test.ts`                                                                      | 0       | 18     | 3      | 0      | 0      | 15 wire literals unchanged; `one()` is an untyped wire body (its cast to `ChantDocument` removed); the round-trip and hydration encoder inputs are decoded from the wire value. G: the three Ad te insertions                                                              |
| `persistence/stored-kind-boundary.test.ts`                                                             | 0       | 7      | 1      | 0      | 3      | W: the decode rejections and accepted control. G: the valid Podatus encoded with its own kind. M: below                                                                                                                                                                    |
| `persistence/persistence-baseline-pins.test.ts`                                                        | 3       | 30     | 0      | 8      | 11     | W: version additions (5), reader base (2), reader rows (22), the wire-inventory envelope (now a wire body). F: inventory figure construction. X: encoder rows that edit the decoded base by spread. M: below. Stale test name corrected                                    |
| `persistence/note-modifiers.test.ts`, `vertical-episema.test.ts`, `browser-document.test.ts`           | 0       | 0      | 0      | 0      | 0      | Parsed-payload edits and production-built documents only; unchanged                                                                                                                                                                                                        |
| **Total**                                                                                              | **122** | **67** | **58** | **10** | **17** |                                                                                                                                                                                                                                                                            |

### CN-3c.1 class-M dispositions

Each is retained unchanged in CN-3c: its subject still checks the stored
kind. The CN-3d disposition is proposed here and decided with that change.

| Use                                                                                                                                                                               | Why class M                                                                              | Coverage that remains                                                                                | Proposed CN-3d disposition                                                                                                                      |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `repeated-notes.test.ts`, insertion of the unequal-pitch mutation (Bistropha, Tristropha)                                                                                         | The notes form a valid Podatus or Torculus; only the stored repeated-note kind is wrong  | The same mutation's v6 decode (W); the X insertion rows; the repeated-note `isValidNeume` matrix (F) | Retire the insertion assertion for this row                                                                                                     |
| `repeated-notes.test.ts`, insertion of the pop mutation (Bistropha, Tristropha)                                                                                                   | One or two equal notes form a valid Punctum or Bistropha                                 | As above                                                                                             | Retire the insertion assertion for this row                                                                                                     |
| `repeated-notes.test.ts`, insertion of the push mutation (Bistropha, Tristropha)                                                                                                  | Three equal notes form a Tristropha; four (Tristropha) have no figure                    | As above                                                                                             | Bistropha: retire the insertion assertion. Tristropha: keep as class X (an unsupported contour)                                                 |
| `stored-kind-boundary.test.ts`, the three in-memory encoder mismatches                                                                                                            | An in-memory stored kind that disagrees with its notes                                   | The six decode rejections and the reader-matrix mismatch rows (W)                                    | Replaced by the encoder's own-`kind` rejection (acceptance criterion 1)                                                                         |
| `persistence-baseline-pins.test.ts`, encoder rows "own kind undefined", "unknown kind", the four mismatches, and the three combined mismatch rows (clef, syllable, duplicate IDs) | The input states or overrides a stored kind                                              | The reader matrix pins the same messages for wire input (W)                                          | Rows mapped to the own-`kind` rejection, with the combined rows' other faults kept by kind-less rows; the mapping is listed with the CN-3d pins |
| `persistence-baseline-pins.test.ts`, encoder rows "six-note scandicus" and "empty punctum"                                                                                        | A stored kind over a note list with no figure (no group of this size exists in the type) | The reader-matrix tuple rows (W)                                                                     | Become kind-less unchecked inputs (still malformed: cardinality)                                                                                |

### `legacyMapNeumeNotes` (O15)

CN-3c.1 removes its three uses in `domain/liquescence.test.ts`: the wide
and unison pairs given to `isValidNeume` are explicit spread figures (the
helper's Podatus and Clivis branch was exactly that spread), and the D5
marked pair is a checked fixture. Its remaining consumers are in
`commands/` (CN-3c.2).

### CN-3c.1 verification

- Pins: no pinned value changed (`git diff` shows no edited hash, count or
  message); `deletion-normalization.test.ts` is untouched, with its 143,909
  digest cases and 134 malformed reference comparisons.
- Tests: 137 files, 3,093 tests (base 136 and 3,082). The test-name diff
  against the base is exactly the 11 constructor self-tests and the renamed
  "pins the eleven bundled examples".
- No production file changes, so the production bundle is unchanged and no
  geometry comparison is required.

### CN-3c.2 inventory

The command suites, and the shared `clef-change.test-cases.ts` whose
`punctum()` they and other suites use. Counted as in CN-3c.1. Under the
plan's insertion row, the eight typed wrappers keep their figure parameter
types, so their candidates are class F and unchanged; `insertNeume`,
`transposeNeume` and clipboard templates take a group from CN-3d, so their
inputs are classified as document inputs. `structural-neume-test-support.ts`
gains `fixtureAt`, the checked twin of `neumeAt` (which stays a figure
builder for figure-level and wire uses).

| File                                                                                                                                                   | F      | W     | G       | X     | M      | Notes                                                                                                                                                                                                                                                                                            |
| ------------------------------------------------------------------------------------------------------------------------------------------------------ | ------ | ----- | ------- | ----- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `commands/insert-clivis.test.ts`                                                                                                                       | 3      | 0     | 1       | 0     | 0      | F: `clivis()` candidate builder and two malformed spread candidates for the typed wrapper (the plan keeps the wrappers' figure parameters). G: document puncta helper                                                                                                                            |
| `commands/insert-podatus.test.ts`                                                                                                                      | 3      | 0     | 1       | 0     | 0      | As insert-clivis                                                                                                                                                                                                                                                                                 |
| `commands/insert-punctum.test.ts`                                                                                                                      | 1      | 0     | 2       | 0     | 0      | F: createPunctum candidate builder. G: the two document puncta (were createPunctum)                                                                                                                                                                                                              |
| `commands/insert-scandicus.test.ts`                                                                                                                    | 4      | 0     | 1       | 0     | 0      | F: candidate builder, typed candidate, two malformed spreads. G: document puncta helper. Two expected-result literals unchanged                                                                                                                                                                  |
| `commands/insert-torculus.test.ts`                                                                                                                     | 4      | 0     | 1       | 0     | 0      | As insert-scandicus (no expected literal)                                                                                                                                                                                                                                                        |
| `commands/divisions.test.ts`                                                                                                                           | 1      | 0     | 2       | 0     | 0      | F: `note()` candidate builder for the typed `insertPunctum`. G: fixture document puncta, replaced Podatus                                                                                                                                                                                        |
| `commands/lyric-anchors.test.ts`                                                                                                                       | 2      | 0     | 2       | 0     | 0      | F: `punctum()` candidate builder and the shared-notes spread candidate for `insertPunctum`. G: 25-punctum document, replaced Podatus                                                                                                                                                             |
| `commands/update-lyric-syllable.test.ts`                                                                                                               | 0      | 0     | 3       | 0     | 0      | Document puncta                                                                                                                                                                                                                                                                                  |
| `commands/climacus-porrectus.test.ts`                                                                                                                  | 3      | 0     | 4       | 0     | 0      | F: `candidate()` builder for `insertClimacus`/`insertPorrectus` and two spread candidates. G: unrelated and tail puncta, `stored()` over a candidate's notes (6 document uses), the equal-outer Porrectus                                                                                        |
| `commands/note-forms.test.ts`                                                                                                                          | 7      | 0     | 1       | 0     | 0      | F: the seven examples, which carry the intended kind for the `allowedNoteForms` oracle and deletion. G: document() checks each example over cloned notes. One expected literal unchanged                                                                                                         |
| `commands/delete-neume.test.ts`                                                                                                                        | 0      | 0     | 5       | 0     | 0      | The five document neumes (identity assertions use the same objects). Expected literal unchanged                                                                                                                                                                                                  |
| `commands/structural-neume-test-support.ts`                                                                                                            | 3      | 0     | 1       | 0     | 0      | F: `uncheckedNeume` inside `oracleKind`, `neumeAt` (figure builder, also the persistence wire inventory's) and `markedVariants`, unchanged. G: new `fixtureAt` (`neumeAt` checked, for document and command inputs)                                                                              |
| `commands/command-family-pins.test.ts`                                                                                                                 | 0      | 0     | 4       | 0     | 0      | T1/T2 sources (2: `fixtureAt`, `fixtureNeume` with the oracle kind) and the entry base document (2). All pins unchanged                                                                                                                                                                          |
| `commands/structural-neume-contracts.test.ts`                                                                                                          | 0      | 0     | 6       | 0     | 0      | `group()` helper, T1/T2 sources (2), merge operands (3)                                                                                                                                                                                                                                          |
| `commands/split-neume.test.ts`                                                                                                                         | 0      | 0     | 3       | 0     | 0      | `group()` helper (oracle kind, valid appearances), T1 and T2 sources                                                                                                                                                                                                                             |
| `commands/insert-note-in-neume.test.ts`                                                                                                                | 0      | 0     | 3       | 0     | 0      | As split-neume                                                                                                                                                                                                                                                                                   |
| `commands/merge-neumes.test.ts`                                                                                                                        | 0      | 0     | 5       | 0     | 0      | `group()` helper, T1 operands (2), T2 partner and marked operand                                                                                                                                                                                                                                 |
| `commands/structural-neume-edit.test.ts`                                                                                                               | 0      | 0     | 1       | 0     | 0      | `group()` helper                                                                                                                                                                                                                                                                                 |
| `commands/structural-neume-accidentals.test.ts`                                                                                                        | 1      | 0     | 3       | 0     | 0      | G: the T3 input documents (context, prefix and target neumes). F: `regroup()`, the independent model of the expected result, stays unchecked                                                                                                                                                     |
| `commands/update-clef.test.ts`                                                                                                                         | 0      | 0     | 8       | 0     | 2      | G: the seven-neume document, the unsafe-position Punctum (valid as a figure; `validateDocument` rejects the pitch). M: below                                                                                                                                                                     |
| `clef-change.test-cases.ts`                                                                                                                            | 0      | 0     | 1       | 0     | 0      | Shared `punctum()` helper, now `fixtureNeume`; its consumers (commands, state, interaction, layout) use it only as a document or `insertNeume` input                                                                                                                                             |
| `commands/clef-changes.test.ts`                                                                                                                        | 0      | 0     | 1       | 0     | 0      | The Podatus in the reorder document                                                                                                                                                                                                                                                              |
| `commands/clef-review-boundaries.test.ts`                                                                                                              | 0      | 0     | 1       | 0     | 0      | The `insertNeume` candidate whose note reuses an existing ID: malformed only at document level                                                                                                                                                                                                   |
| `commands/mora-scope.test.ts`                                                                                                                          | 0      | 1     | 0       | 0     | 0      | v2 wire envelope, unchanged                                                                                                                                                                                                                                                                      |
| `commands/move-neume.test.ts`                                                                                                                          | 0      | 0     | 8       | 0     | 1      | G: five document neumes, the beyond-staff Punctum (was a spread of a figure), and the two `transposeNeume` inputs (group → group from CN-3d, plan 3.4). M: below. Expected toMatchObject literals unchanged                                                                                      |
| `commands/move-note.test.ts`                                                                                                                           | 6      | 0     | 6       | 0     | 4      | F: the five base figures for spread variants, and the pre-CN-3a.2 result (stored kind over moved notes) given to `isValidNeume`, which replaced `legacyMapNeumeNotes`. G: `stored()` over the base document, near and equal Podatus, wide and equal-adjacent Scandicus, tight Torculus. M: below |
| `commands/musical-passage-clipboard.test.ts`                                                                                                           | 2      | 0     | 21      | 0     | 2      | G: `punctum()` helper, the 18 variants, the Punctum paste template, the ascending Podatus template. F: the two pre-CN-3a.2 results given to `isValidNeume` and read for kind, which replaced `legacyMapNeumeNotes`. M: below                                                                     |
| `commands/delete-note.test.ts`                                                                                                                         | 0      | 0     | 5       | 0     | 0      | Four document neumes (identity assertions use the same objects) and the `torculusDocument` Torculus                                                                                                                                                                                              |
| `commands/intent-constructors.test.ts`                                                                                                                 | 0      | 0     | 1       | 0     | 4      | G: the Pes for `updateNeumeLiquescence`. M: below. Palette-tool rows of `insertEditorNeume` name tools, not stored neumes, and are not counted                                                                                                                                                   |
| `commands/group-cardinality.test.ts`                                                                                                                   | 0      | 0     | 0       | 0     | 2      | M: below                                                                                                                                                                                                                                                                                         |
| `commands/command-supplemental-pins.test.ts`                                                                                                           | 1      | 0     | 8       | 0     | 2      | G: the three liquescent figures, the signed document (3), base Punctum, the accepted Clivis control. F: the `insertPodatus` candidate (typed wrapper). M: below. Expected literals and spreads unchanged; the palette rows are not counted                                                       |
| `commands/vertical-episema.test.ts`                                                                                                                    | 0      | 0     | 0       | 0     | 0      | Production-built documents only; unchanged                                                                                                                                                                                                                                                       |
| `commands/resolve-toolbar-neume-insertion.test.ts`, `update-document-title.test.ts`, `update-lyric-alignment.test.ts`, `update-note-modifiers.test.ts` | 0      | 0     | 0       | 0     | 0      | No kind-bearing construction; unchanged                                                                                                                                                                                                                                                          |
| **Total**                                                                                                                                              | **41** | **1** | **109** | **0** | **17** |                                                                                                                                                                                                                                                                                                  |

### CN-3c.2 class-M dispositions

Retained unchanged, as in CN-3c.1; each test's input carries a comment.

| Use                                                                                                                                                             | Why class M                                                                                   | Coverage that remains                                                                    | Proposed CN-3d disposition                                                                                                              |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `commands/update-clef.test.ts`, wrongContour: an ascending pair stored as Clivis                                                                                | The notes form a valid Podatus; only the stored kind is wrong                                 | The unsafe-position row; the persistence decode rejections (W)                           | Retire the row: a kind-less group has no stored contour to disagree with                                                                |
| `commands/update-clef.test.ts`, missing: an empty note list stored as Punctum                                                                                   | A stored kind over a note list with no figure                                                 | The unsafe-position row                                                                  | Becomes a kind-less malformed group (X) once the type allows an empty list to be expressed unchecked                                    |
| `commands/move-neume.test.ts`, "does not translate or repair an invalid $kind" (descending Podatus, ascending Clivis)                                           | Each pair is a valid figure of the other kind; only the stored kind is wrong                  | `transposeNeume`'s null on an inexact sum; the move-neume family pins                    | Retire: a kind-less group has no stored kind to contradict                                                                              |
| `commands/move-note.test.ts`, "rejects an equal-pitch Clivis move" (unison stored as Clivis)                                                                    | A valid Bistropha; only the stored kind is wrong                                              | The equal-pitch Podatus rows (G) and the family pins                                     | Retire                                                                                                                                  |
| `commands/move-note.test.ts`, "rejects movement of an already reversed Clivis" (ascent stored as Clivis)                                                        | A valid Podatus; only the stored kind is wrong                                                | As above                                                                                 | Retire                                                                                                                                  |
| `commands/move-note.test.ts`, reversedLowerMove in "rejects equal-pitch and reversed movements" (descent stored as Podatus)                                     | A valid Clivis; only the stored kind is wrong                                                 | The nearPodatus assertions in the same test (G)                                          | Retire that document and its assertion; keep the test                                                                                   |
| `commands/move-note.test.ts`, "rejects, no longer repairs, a move of $name" (Podatus over a unison, Torculus over [0, 2, 2])                                    | A stored kind its notes do not form                                                           | The supplemental pins                                                                    | Podatus row: retire. Torculus row: becomes a kind-less group with an unsupported contour (X) once unchecked construction can express it |
| `commands/musical-passage-clipboard.test.ts`, descendingPodatus template in "rejects a template whose notes form another figure"                                | A valid Clivis template; only the stored kind is wrong                                        | "rejects pitches that would change the template figure" (G)                              | Retire: a NoteGroup template has no kind to contradict                                                                                  |
| `commands/musical-passage-clipboard.test.ts`, the copy source in "copying a mismatched stored figure is rejected at copy"                                       | A valid Clivis stored as Podatus                                                              | The copy rows of the supplemental pins                                                   | Retire                                                                                                                                  |
| `commands/intent-constructors.test.ts`, `insertNeume` "rejects an intended figure with $name" (stated Scandicus over no notes, six notes)                       | A stated kind over a note list with no figure                                                 | group-cardinality's insertion rows                                                       | Becomes a kind-less malformed group (X) once unchecked construction can express it                                                      |
| `commands/intent-constructors.test.ts`, `insertNeume` "rejects every sparse candidate" (798 = 14 stated kinds × 57 sparse masks)                                | The count is over stated kinds                                                                | The same masks per kind                                                                  | Becomes the 57 kind-less sparse groups (X); the pinned count is then re-derived and recorded, not regenerated silently                  |
| `commands/intent-constructors.test.ts`, `updateNeumeLiquescence` "keeps the stored kind as the intent" (descent stored as Podatus)                              | A valid Clivis; only the stored kind is wrong                                                 | The out-of-range rows; the liquescence D-rules in domain/liquescence.test.ts             | Retire: with no stored kind the descent is a Clivis, so the test's premise no longer exists                                             |
| `commands/intent-constructors.test.ts`, `updateNeumeLiquescence` "rejects a figure with $name" (stored Podatus over no notes, six notes)                        | A stored kind over a note list with no figure                                                 | group-cardinality's liquescence rows                                                     | Becomes a kind-less malformed group (X)                                                                                                 |
| `commands/group-cardinality.test.ts`, `malformed()`: every document, `insertNeume`, `transposeNeume`, `allowsNotePatch` and copy input (4 sources × empty, six) | A stored kind over a note list with no figure, made by mutating a figure's tuple              | None beyond these; they are the cardinality regression tests                             | Become kind-less malformed groups (X): the same eight shapes without a kind, the assertions unchanged                                   |
| `commands/group-cardinality.test.ts`, the paste template ({ ...neume, id: '', notes } as Neume)                                                                 | As above, as a clipboard template                                                             | As above                                                                                 | As above, as a kind-less template                                                                                                       |
| `commands/command-supplemental-pins.test.ts`, "insertion: a Clivis over ascending notes rejects", `insertNeume`                                                 | A stated kind that disagrees with its notes; `insertNeume` takes a kind-less group from CN-3d | The `insertPodatus` row (F), which keeps the stated-kind check through its typed wrapper | Move to `insertClivis` (typed wrapper, F), keeping the pin                                                                              |
| `commands/command-supplemental-pins.test.ts`, "insertion: a Torculus over a Scandicus contour rejects", `insertNeume`                                           | As above                                                                                      | As above                                                                                 | Move to `insertTorculus` (typed wrapper, F), keeping the pin                                                                            |

### `legacyMapNeumeNotes` retired (O15)

CN-3c.2 removes its last four uses and deletes
`domain/legacy-map-neume-notes-test-support.ts`. Each was a
characterization of the pre-CN-3a.2 path over a Podatus or Torculus, for
which the helper's branch was exactly the stored kind kept over the mapped
notes. Each now states that result inline with `uncheckedNeume` (class F,
given to `isValidNeume` or read for its kind), with unchanged assertions:

| Test                                                                                          | Was                                                      | Now                                                           |
| --------------------------------------------------------------------------------------------- | -------------------------------------------------------- | ------------------------------------------------------------- |
| `move-note.test.ts`, "rejects, no longer repairs, a move of $name"                            | `legacyMapNeumeNotes(neume, move one note)`              | `uncheckedNeume('malformed', kind, the moved notes)`          |
| `musical-passage-clipboard.test.ts`, "rejects a template whose notes form another figure"     | `legacyMapNeumeNotes(descendingPodatus, identity)`       | `uncheckedNeume('', 'podatus', [...descendingPodatus.notes])` |
| `musical-passage-clipboard.test.ts`, "copying a mismatched stored figure is rejected at copy" | `legacyMapNeumeNotes(source.neumes[0], blank IDs)?.kind` | `uncheckedNeume('', stored kind, blank-ID notes).kind`        |

No evidence is lost: the frozen helper ran no historical production code,
and its Punctum-to-Tristropha branches were a spread of the stored figure.
The testing guide's mention is updated.

### CN-3c.2 verification

- Pins: no pinned value changed; `command-family-pins.test.ts` and
  `command-supplemental-pins.test.ts` pass unchanged over the checked
  sources. `deletion-normalization.test.ts` is untouched.
- Tests: 137 files, 3,093 tests; the test-name set is identical to
  CN-3c.1's. Every assertion is kept with its matcher and expected value;
  only the three arguments in the table above changed.
- A temporary instrumented run of the full suite logged every constructor
  call that rejected or that `uncheckedGroup` received: only the
  self-tests' intended rejections occurred.
- A type probe (`ChantDocument.neumes`, `fixtureNeume` and `uncheckedGroup`
  temporarily typed `NoteGroup`; not committed) reports no remaining
  figure-typed document input in these suites other than the class-M uses
  above; its other errors are test-helper parameter types and production
  signatures, which CN-3d changes.
- No production file changes, so the production bundle is unchanged and no
  geometry comparison is required.

### CN-3c.3 inventory

The layout, rendering, playback, state and interaction suites, and the
verification fixture modules that they import
(`docs/verification/intra-syllable-grouping/fixtures.ts` and
`docs/verification/word-composition/*.ts`). These modules feed only Vitest
layout tests; the browser suite reads JSON, so they now use the checked
constructors. G and X count constructor call sites (a helper body counts
once). F counts the remaining figure literals that carry notes. Expected
literals are excluded.

Where a file builds documents through a local helper (`documentWith`,
`createDocument`, `score`) from figure builders that also feed
figure-level subjects, the builders stay figures. The helper checks each
figure once, with a local `stored()` over the same note objects, as in
CN-3c.2's `move-note.test.ts`. No class-M use was found in these suites.

| File                                                                                                                           | F      | W     | G       | X     | M     | Notes                                                                                                                                                                     |
| ------------------------------------------------------------------------------------------------------------------------------ | ------ | ----- | ------- | ----- | ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `docs/verification/intra-syllable-grouping/fixtures.ts`                                                                        | 0      | 0     | 20      | 0     | 0     | `punctum()` and `pes()` helpers and 18 literals of the Kyrie and all-kinds specimens                                                                                      |
| `docs/verification/word-composition/auditione.ts`                                                                              | 0      | 0     | 2       | 0     | 0     | The two neumes of each specimen                                                                                                                                           |
| `docs/verification/word-composition/corpus.ts`                                                                                 | 0      | 0     | 1       | 0     | 0     | `neume()` helper (one body, seven branches)                                                                                                                               |
| `docs/verification/word-composition/et-lux.ts`                                                                                 | 0      | 0     | 1       | 0     | 0     | `makeNeume()` helper (one body, four branches); the recipes name kinds but are not neumes                                                                                 |
| `interaction/multi-system-editing.test.ts`                                                                                     | 0      | 0     | 1       | 0     | 0     | Document inputs                                                                                                                                                           |
| `interaction/neume-entry.test.ts`                                                                                              | 0      | 0     | 2       | 0     | 0     | Document inputs                                                                                                                                                           |
| `interaction/resolve-graphical-neume-placement.test.ts`                                                                        | 1      | 0     | 1       | 0     | 0     | G: `stored()` at `documentWith`. F: the `punctum()` builder it checks                                                                                                     |
| `layout/accidental-geometry.test.ts`                                                                                           | 0      | 0     | 18      | 0     | 0     | Document inputs                                                                                                                                                           |
| `layout/authored-forms.test.ts`                                                                                                | 0      | 0     | 4       | 0     | 0     | Document inputs                                                                                                                                                           |
| `layout/clef-geometry.test.ts`                                                                                                 | 0      | 0     | 1       | 0     | 0     | G: the 30 Puncta (were a kind-overriding spread of an example neume)                                                                                                      |
| `layout/clef-review-regressions.test.ts`                                                                                       | 0      | 0     | 1       | 0     | 0     | Document inputs                                                                                                                                                           |
| `layout/climacus-porrectus-geometry.test.ts`                                                                                   | 0      | 0     | 1       | 0     | 0     | G: `stored()` at `documentWith`; the figure builders, which also feed `buildNeumeGeometry`, stay figures                                                                  |
| `layout/climacus-porrectus-layout.test.ts`                                                                                     | 1      | 0     | 1       | 0     | 0     | As above                                                                                                                                                                  |
| `layout/compound-directional-geometry.test.ts`                                                                                 | 0      | 0     | 7       | 0     | 0     | G: score documents (`Array.from` and `score()`), the fallback documents and prefix, and the deletion-survivor sweep (was `as Neume`; all 15,552 inputs are valid figures) |
| `layout/division-layout.test.ts`                                                                                               | 0      | 0     | 1       | 0     | 0     | Document inputs                                                                                                                                                           |
| `layout/extended-scandicus-climacus-geometry.test.ts`                                                                          | 0      | 0     | 1       | 0     | 0     | Document inputs                                                                                                                                                           |
| `layout/graphical-neume-placement.test.ts`                                                                                     | 1      | 0     | 1       | 0     | 0     | As above                                                                                                                                                                  |
| `layout/graphical-placement-preview.test.ts`                                                                                   | 0      | 0     | 1       | 0     | 0     | Document inputs                                                                                                                                                           |
| `layout/intra-syllable-spacing.test.ts`                                                                                        | 0      | 0     | 23      | 0     | 0     | Document inputs                                                                                                                                                           |
| `layout/layout-chant.test.ts`                                                                                                  | 5      | 0     | 1       | 0     | 0     | G: `stored()` at `createDocument`, and the appended Clivis. F: the five figure builders. One expected literal unchanged                                                   |
| `layout/ledger-lines.test.ts`                                                                                                  | 0      | 0     | 10      | 0     | 0     | G: `punctaDocument`, the far `punctum()`, its variants and the Porrectus ribbon                                                                                           |
| `layout/lyric-alignment.test.ts`                                                                                               | 0      | 0     | 1       | 0     | 0     | As clef-geometry, 60 Puncta                                                                                                                                               |
| `layout/lyric-spacing.test.ts`                                                                                                 | 0      | 0     | 2       | 0     | 0     | G: the runtime matrix that overrode a stored kind with `Object.assign` is now one checked fixture per cell                                                                |
| `layout/multi-system-layout.test.ts`                                                                                           | 1      | 0     | 1       | 0     | 0     | G: `stored()` at `documentWith`. F: `punctum()`, `compact()` and the high Scandicus spread                                                                                |
| `layout/neume-geometry.test.ts`                                                                                                | 4      | 0     | 1       | 0     | 0     | G: `stored()` at `documentWith`. F: `twoNote()`, the compound and prefix figures. One expected literal unchanged                                                          |
| `layout/pes-subpunctis-geometry.test.ts`                                                                                       | 0      | 0     | 1       | 0     | 0     | Document inputs                                                                                                                                                           |
| `layout/scandicus-torculus-geometry.test.ts`                                                                                   | 0      | 0     | 1       | 0     | 0     | G: `stored()` at `documentWith`; figure builders unchanged                                                                                                                |
| `layout/system-vertical-layout.test.ts`                                                                                        | 0      | 0     | 1       | 0     | 0     | Document inputs                                                                                                                                                           |
| `layout/word-composition.test.ts`                                                                                              | 0      | 0     | 2       | 0     | 0     | G: the kind-overriding spread is now a checked fixture                                                                                                                    |
| `playback/performance-navigation.test.ts`                                                                                      | 0      | 0     | 3       | 0     | 0     | `punctum()` helper, the Tristropha (was `as Neume[]`)                                                                                                                     |
| `playback/proofreading-performance.test.ts`                                                                                    | 22     | 0     | 3       | 3     | 0     | G: `stored()` at `score()`, and two checked neumes in the forms test. F: 22 figure literals given to `score()`, which checks them. X: below                               |
| `rendering/neume-selection-bounds.test.ts`                                                                                     | 0      | 0     | 2       | 0     | 0     | Document inputs                                                                                                                                                           |
| `rendering/range-selection-bounds.test.ts`                                                                                     | 0      | 0     | 2       | 0     | 0     | Document inputs                                                                                                                                                           |
| `rendering/score-accessible-description.test.ts`                                                                               | 0      | 0     | 2       | 0     | 0     | Document inputs                                                                                                                                                           |
| `state/clef-transactions.test.ts`                                                                                              | 0      | 0     | 2       | 0     | 0     | Document inputs                                                                                                                                                           |
| `state/document-history.test.ts`                                                                                               | 0      | 0     | 1       | 0     | 0     | Document inputs                                                                                                                                                           |
| `state/editor-session.test.ts`                                                                                                 | 0      | 0     | 3       | 0     | 0     | Document inputs                                                                                                                                                           |
| `state/lyric-move.test.ts`                                                                                                     | 0      | 0     | 1       | 0     | 0     | Document inputs                                                                                                                                                           |
| `state/note-form-feedback.test.ts`                                                                                             | 0      | 0     | 1       | 0     | 0     | Document inputs                                                                                                                                                           |
| `state/passage-clipboard.test.ts`                                                                                              | 0      | 0     | 1       | 0     | 0     | The Clivis document (was annotated `Neume`)                                                                                                                               |
| `state/range-selection.test.ts`                                                                                                | 0      | 0     | 3       | 0     | 0     | Document inputs                                                                                                                                                           |
| `state/selected-note-accidental.test.ts`                                                                                       | 0      | 0     | 2       | 0     | 0     | Document inputs                                                                                                                                                           |
| `state/selection.test.ts`                                                                                                      | 0      | 0     | 4       | 0     | 0     | Document inputs                                                                                                                                                           |
| `state/syllable-workflow.test.ts`                                                                                              | 0      | 0     | 1       | 0     | 0     | Document inputs                                                                                                                                                           |
| `state/transition-precedence.test.ts`                                                                                          | 0      | 0     | 1       | 0     | 0     | Document inputs                                                                                                                                                           |
| `docs/verification/word-composition/inspect-corpus.ts`                                                                         | 0      | 0     | 0       | 0     | 0     | Reads `semantic.kind` of decoded documents; no construction (CN-3d)                                                                                                       |
| `layout/liquescent-geometry.test.ts`                                                                                           | 1      | 0     | 0       | 0     | 0     | F: a figure given to `geometryKindFor`                                                                                                                                    |
| `layout/ledger-modifiers.test.ts`                                                                                              | 1      | 0     | 0       | 0     | 0     | F: the candidate sweep, filtered by `isValidNeume`, feeds `buildNeumeGeometry` only                                                                                       |
| `layout/system-layout-assembly.test.ts`                                                                                        | 1      | 0     | 0       | 0     | 0     | F: `punctum()` feeds the system assembler, not a document                                                                                                                 |
| `layout/note-modifiers.test.ts`, `layout/vertical-episema.test.ts`                                                             | 0      | 2     | 0       | 0     | 0     | W: v2 and v5 wire envelopes, decoded                                                                                                                                      |
| `rendering/note-accessible-label.test.ts`, `interaction/get-graphical-neume-kind.test.ts`, `neume-entry-pitches.test-cases.ts` | 0      | 0     | 0       | 0     | 0     | Kind names, tool kinds and entry intents; no neume construction                                                                                                           |
| **Total**                                                                                                                      | **38** | **2** | **141** | **3** | **0** |                                                                                                                                                                           |

### CN-3c.3 class-X inputs

`proofreading-performance.test.ts` has three neume-level malformations
that a checked fixture rejects: a quilisma Punctum, a mora of 2, and a
Torculus first-note mora (ADR 0018). Each is now an `uncheckedGroup` in a
document built beside `score()`, which would otherwise check it. The
assertions are unchanged, and the instrumented run shows that each one
reaches `interpretProofreadingPlayback`.

### CN-3c.3 verification

- Pins: no pinned value changed.
- Tests: 137 files, 3,093 tests; the test-name set is identical to
  CN-3c.2's. No assertion line was added or removed.
- Instrumented run (temporary): only the self-tests' intended rejections
  occurred. `uncheckedGroup` received only the three class-X inputs,
  none of which is a valid figure.
- Type probe (as in CN-3c.2): no figure-typed document input remains in
  these suites. The other reports are reads (`isValidNeume` over a
  document, `semantic.kind`) and helper parameter types, which CN-3d
  changes.
- Timing: the compound deletion-survivor sweep takes about 0.67 s per
  kind locally (was about 0.56 s); no timeout changed.
- No production file changes, and the production bundle is byte-identical
  to a master build, so no geometry comparison is required.

## CN-3d: representation switch

The owner accepted
[ADR 0029](../../adrs/0029-derive-neume-figures-from-open-note-groups.md) on
2026-12-16 under decision O10, with the qualifications of the
[CN-3 plan](../../plans/cn-3-kind-less-representation.md). The acceptance
covers the direction only. It authorizes no open-ended groups, new contours,
new engraving constructions, authored grouping relationships, vocabulary
expansion or new persistence version. CN-3d is the representation switch of
plan sections 3–9. Base: `36f629c` (CN-3c.3). CN-3e is not begun, and the
frozen reference is kept.

### What changed

- `ChantDocument.neumes` is `NoteGroup[]`. The readonly 1–5 tuple and
  `kind?: never` are kept, and `Neume` is the derived figure union. No
  compiler setting changed. Production adds no `any`, non-null assertion or
  unchecked cast.
- Every producer builds a group explicitly. `mapGroupNotes` now builds
  `{ id, notes, liquescence? }` instead of spreading, so no other key is
  carried (O13).
- Commands map groups with `mapGroupNotes` and validate them with
  `validateGroup`. `insertNeume` takes a group. The eight typed wrappers keep
  their figure parameters and their intended kind through `insertFigure`
  (`figureAs`, then the group is stored). Palette entry checks its tool's
  kind with `figureAs`. Deletion takes and returns groups (plan 4.1).
- CN-2 commands return groups. Their liquescence precondition reads the
  regrouped group's liquescence only for a Podatus or Clivis contour
  (`regroupedLiquescence`), as `neumeLiquescence` read the figure.
- Layout derives figures once per pass (`figureOrThrow`). A group with no
  figure throws `Neume <id> at index <i> has no current figure (notes:
<ids>).` The UI, the session and playback derive at their boundary.
- Clipboard templates are groups.
- The reader keeps the wire stage, every version gate and every message.
  It rejects a kind that disagrees with the notes, then maps to the group.
  The writer derives the kind on encode, after a strict own-key shape.

### O14: cardinality guards, one by one

| Path                                                                                     | Guard                                       | Why                                                                                                                       |
| ---------------------------------------------------------------------------------------- | ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Move note, move neume (`transposeNeume`), form, modifiers, mora scope, `allowsNotePatch` | Removed                                     | Group input. `mapGroupNotes` classifies before mapping (null for no figure), and `validateGroup` rejects any other length |
| Copy, paste                                                                              | Removed                                     | The same, over the source group and the template                                                                          |
| `updateNeumeLiquescence`                                                                 | Removed                                     | `neumeFigure` of the stored group is null outside one to five slots                                                       |
| `insertFigure` (the eight typed wrappers)                                                | Kept                                        | Figure input: `groupOfFigure` would throw a `RangeError`                                                                  |
| Palette entry                                                                            | Kept (entry count; `groupNotes` null check) | The tool's pitch count is its own contract (CN-3a.3)                                                                      |

`group-cardinality.test.ts` covers every path with kind-less groups of no
notes and six notes. Its insertion test also covers `insertFigure` with the
out-of-range figures.

### Malformed-input dispositions outside the valid domain

These were planned. None is a new disposition.

- **Encoder messages.** Any own `kind` (including `kind: undefined`) fails
  with `Expected fields: id, kind, notes.`. A group with no figure fails
  with the contour message, after any note-level fault. The changed rows
  are listed below.
- **Deletion of an unclassifiable group** returns it unchanged (plan 4.1).
  Through CN-3c the stored kind took part in the policy, and 15 of the 34
  K2 deletions normalized: 13 as the reference did, plus the 2 recorded
  `pes-subpunctis contour 0,3,4,2,1` differences. All 34 are now pinned as
  `unchanged`.
- **UI and session.** A selected group with no figure is treated as no
  selection, so no toolbar and no figure-derived text are shown.
- **Playback.** A group with no figure, or one whose appearance its figure
  cannot carry, is an `invalid-score`.
- **`AccidentalPropertiesControls`.** The anchor label reads the derived
  figure's kind. Without that change it would have read the absent stored
  kind.

### Encoder error matrix (`persistence-baseline-pins.test.ts`)

Each row's input is unchanged except where noted. Expected messages follow
plan 5.2.

| Row                                                     | CN-3b message                                             | CN-3d message                                         |
| ------------------------------------------------------- | --------------------------------------------------------- | ----------------------------------------------------- |
| own kind undefined                                      | Unsupported neume kind.                                   | Expected fields: id, kind, notes.                     |
| unknown kind                                            | Unsupported neume kind.                                   | Expected fields: id, kind, notes.                     |
| mismatch: podatus stored as clivis                      | Invalid neume contour, note form or rhythmic pattern.     | Expected fields: id, kind, notes.                     |
| mismatch: unison stored as podatus                      | Invalid neume contour, note form or rhythmic pattern.     | Expected fields: id, kind, notes.                     |
| mismatch: torculus notes stored as porrectus            | Invalid neume contour, note form or rhythmic pattern.     | Expected fields: id, kind, notes.                     |
| mismatch: three notes stored as podatus                 | Two-note neume requires two notes.                        | Expected fields: id, kind, notes.                     |
| six-note scandicus (input loses its kind)               | Scandicus and Climacus require three, four or five notes. | Invalid neume contour, note form or rhythmic pattern. |
| empty punctum (input loses its kind)                    | Punctum requires one note.                                | Invalid neume contour, note form or rhythmic pattern. |
| clef error and mismatch                                 | Clefs require C/F and staff line 1–4.                     | unchanged                                             |
| mismatch and syllable error                             | Invalid neume contour, note form or rhythmic pattern.     | Expected fields: id, kind, notes.                     |
| mismatch and duplicate IDs                              | Invalid neume contour, note form or rhythmic pattern.     | Expected fields: id, kind, notes.                     |
| clef error and unsupported contour (new, kind-less)     | —                                                         | Clefs require C/F and staff line 1–4.                 |
| unsupported contour and syllable error (new, kind-less) | —                                                         | Invalid neume contour, note form or rhythmic pattern. |
| unsupported contour and duplicate IDs (new, kind-less)  | —                                                         | Invalid neume contour, note form or rhythmic pattern. |

The other nine rows are unchanged. "unsupported contour stored as torculus"
keeps its name, and its input is now kind-less. The three new rows keep the
precedence that the combined mismatch rows pinned, beside a neume fault that
a group can express. The 99 reader rows are unchanged.

`stored-kind-boundary.test.ts`: the three CN-3b encoder mismatch rows now
expect the own-`kind` rejection. They keep their names, under the new
describe "encode rejects any own kind on an in-memory group". Two rows are
added: an own agreeing kind and an own `kind: undefined`. Through CN-3c
these rows failed with the contour message, and "three notes" with
`Two-note neume requires two notes.`.

### Class-M dispositions (34 uses)

All 34 take the disposition recorded in CN-3c.1 and CN-3c.2. None was
changed.

| Use                                                                                  | Outcome                                                                                                                                                                  |
| ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `repeated-notes.test.ts`: insertion of the unequal-pitch, pop and push mutations (3) | Insertion assertion retired for unequal pitch, pop, and push on a Bistropha; push on a Tristropha (four equal notes) kept as class X. The wire decode of every row stays |
| `stored-kind-boundary.test.ts`: the three encoder mismatches (3)                     | Replaced by the own-`kind` rejection, as above                                                                                                                           |
| `persistence-baseline-pins.test.ts`: nine kind-stating encoder rows (9)              | Mapped to the own-`kind` rejection; three kind-less precedence rows added                                                                                                |
| `persistence-baseline-pins.test.ts`: six-note Scandicus, empty Punctum (2)           | Kind-less unchecked inputs (class X); message as above                                                                                                                   |
| `update-clef.test.ts`: wrongContour (1)                                              | Retired (document and assertion)                                                                                                                                         |
| `update-clef.test.ts`: missing (1)                                                   | Kind-less empty group (X)                                                                                                                                                |
| `move-neume.test.ts`: "does not translate or repair an invalid $kind" (1)            | Retired (2 parameterized tests)                                                                                                                                          |
| `move-note.test.ts`: equal-pitch Clivis, reversed Clivis (2)                         | Retired (4 parameterized tests)                                                                                                                                          |
| `move-note.test.ts`: reversedLowerMove (1)                                           | Document and assertion retired; the test keeps its nearPodatus assertions                                                                                                |
| `move-note.test.ts`: "rejects, no longer repairs" (1)                                | Podatus row retired; Torculus row's document input is a kind-less group (X), its figure-level characterization unchanged (F)                                             |
| `musical-passage-clipboard.test.ts`: descendingPodatus template, mismatched copy (2) | Both tests retired                                                                                                                                                       |
| `intent-constructors.test.ts`: `insertNeume` out-of-range (1)                        | Kind-less groups (X)                                                                                                                                                     |
| `intent-constructors.test.ts`: sparse candidates (1)                                 | 57 kind-less sparse groups (X), one per mask: 1 + 3 + 7 + 15 + 31, re-derived from the masks (was 798 = 14 × 57)                                                         |
| `intent-constructors.test.ts`: "keeps the stored kind as the intent" (1)             | Retired                                                                                                                                                                  |
| `intent-constructors.test.ts`: liquescence out-of-range (1)                          | Kind-less groups (X)                                                                                                                                                     |
| `group-cardinality.test.ts`: `malformed()`, paste template (2)                       | Kind-less groups and template (X); assertions unchanged; `insertFigure` added for the figures (F)                                                                        |
| `command-supplemental-pins.test.ts`: two `insertNeume` mismatch rows (2)             | Moved to `insertClivis` and `insertTorculus` (F); pinned lines unchanged                                                                                                 |

### Tests

137 files and 3,088 tests at the head, against 3,093 at the base. By name,
17 tests are gone and 12 are new. Five of each are the same test renamed
under a rewritten describe or name: one in the clipboard suite and four in
`stored-kind-boundary.test.ts`. The rest are:

- **Retired (12):** move-neume "does not translate or repair an invalid"
  (2); move-note equal-pitch Clivis (2), reversed Clivis (2) and the
  repair test's Podatus row (1); clipboard "rejects a template whose notes
  form another figure, as before" and "copying a mismatched stored figure is
  rejected at copy" (2); intent-constructors "keeps the stored kind as the
  intent" (1); deletion-normalization "reports the malformed-input
  differences" (1), split into the three tests below; and the constructor
  self-test "throws for notes with no classified contour (decided per test
  until CN-3d)" (1), replaced below.
- **New (7):** deletion-normalization "classifies the malformed sample as
  recorded", "reports the N malformed-input differences (39 comparisons)"
  and "keeps K2 and authored-notation groups robust (48 deletions, reviewed
  outcomes)"; the constructor self-test "expresses an empty, six-note or
  sparse list as given"; two own-`kind` encoder rows; and the layout
  invariant "derives every figure once and names a group with no figure".
- **Added assertions in existing tests:** wireDocument's by-reference
  fields; `insertFigure` with out-of-range figures in
  `group-cardinality.test.ts`.

**Changed assertions** (not retirements):

- Expected results that stated a stored kind now read the derived figure.
  For toEqual/toMatchObject literals that is `figureOf(group)` or
  `kindOf(group)`. For own-key lists it is `['id', 'notes']` instead of
  `['id', 'kind', 'notes']`.
- `toBe(figure)` after a typed insertion became
  `storedFormMismatch(group, figure)` (16 sites). It checks the ID, the own
  keys, the same note objects and the intended kind; redo identity stays
  asserted as `toBe(inserted.present)`.
- The command-family and supplemental result checks replace stored-kind
  agreement with "valid by `validateGroup` and no own `kind`".
- The deletion postconditions do the same, with own keys exactly
  `id,notes`.
- Class-W comparisons of decoded documents with wire values go through
  `figureShapedDocument`. Tests that serialized an in-memory document
  (repeated-note, Pes subpunctis and mora-scope mora matrices, the bundled
  split/merge sweep) serialize `wireDocument` output, mutated as wire data
  where invalid, built before the exception assertion.
- Fixture construction was moved out of the broad `toThrow()` callbacks in
  `native-document.test.ts` (2) and `persistence/liquescence.test.ts` (1).

### Frozen reference (plan 7)

- The adapter of 7.1 (`runSubject`, `SubjectOutcome`) classifies the
  subject's outcome at group level. Each inventory case builds
  `groupOfFigure(neume)` once. A reference rejection must be the input group
  itself. A normalized result must match the reference's kind, ID, own keys
  without `kind`, values, note objects and survivor order, and is never
  unclassifiable.
- The valid inventory is unchanged: 143,909 deletions, every one agreeing,
  with the same transition and absent-ID sets. The digest is certified case
  by case by the reference, with every per-variant SHA-256 and the total
  unchanged.
- The 134 malformed comparisons are split (7.2, O11). The 34 inputs are
  classified by name, not by the subject. An asserted test pins the counts:
  K1 16 inputs and 61 comparisons, K2 6 and 34, N 12 and 39 (4
  authored-notation inputs with 14, 8 duplicate-ID inputs with 25).
  - N (39) stays a reference comparison, with the subject on a kind-less
    group of the same ID, notes and appearance. Exactly the 8 duplicate-ID
    differences remain.
  - K1 and K2 (95) are retired as reference comparisons.
  - K2 and the authored-notation inputs have 48 group-level robustness
    cases. The subject never throws, and every outcome is pinned as a
    reviewed list. The authored outcomes equal the reference's.
- Source revision of the reference: `85eb637`. The last commit that ran all
  134 comparisons is `36f629c3ed524b7d46fd2de0e8b876c12ec8c6be`, where the
  test source stays.

The 34 inputs and their classes:

- K1 (16): the wrong-contour inputs `podatus 3,1`, `podatus 2,2`,
  `clivis 1,3`, `bistropha 1,2`, `tristropha 1,2,3`, `scandicus 0,2,1`,
  `climacus 3,1,2`, `torculus 0,0,0`, `torculus 2,1,0`, `porrectus 0,1,2`,
  `porrectus-flexus 0,1,2,3`, `scandicus-flexus 3,2,1,0` and
  `climacus-resupinus 0,1,0,1`; and "punctum with two notes", "podatus with
  three notes" and "climacus with two notes".
- K2 (6): `scandicus 0,1,1,2`, `climacus 4,3,2,2,1`,
  `pes-subpunctis 0,0,0,0`, `pes-subpunctis 0,3,4,2,1`,
  `torculus-resupinus 0,0,0,0`; and "scandicus with six notes".
- N, authored notation (4): "clivis with a quilisma", "torculus with a
  first-note mora", "torculus with liquescence" and "epiphonus with an
  episema on the second note".
- N, duplicate IDs (8): Bistropha, Podatus, Scandicus (first, outer),
  Torculus (outer), Climacus, Pes subpunctis and Torculus resupinus with
  duplicate IDs.

The 21 CN-1b difference rows, verbatim (reference outcome → subject
outcome):

| Row                                                                            | Class | CN-3d   |
| ------------------------------------------------------------------------------ | ----- | ------- |
| `tristropha contour 1,2,3, delete n0: unchanged -> podatus/2`                  | K1    | retired |
| `tristropha contour 1,2,3, delete n1: unchanged -> podatus/2`                  | K1    | retired |
| `tristropha contour 1,2,3, delete n2: unchanged -> podatus/2`                  | K1    | retired |
| `scandicus contour 0,2,1, delete n0: podatus/2 -> clivis/2`                    | K1    | retired |
| `pes-subpunctis contour 0,3,4,2,1, delete n3: unchanged -> scandicus-flexus/4` | K2    | retired |
| `pes-subpunctis contour 0,3,4,2,1, delete n4: unchanged -> scandicus-flexus/4` | K2    | retired |
| `punctum with two notes, delete n0: removed -> punctum/1`                      | K1    | retired |
| `punctum with two notes, delete n1: removed -> punctum/1`                      | K1    | retired |
| `podatus with three notes, delete n0: punctum/1 -> podatus/2`                  | K1    | retired |
| `podatus with three notes, delete n1: punctum/1 -> podatus/2`                  | K1    | retired |
| `podatus with three notes, delete n2: punctum/1 -> podatus/2`                  | K1    | retired |
| `climacus with two notes, delete n0: throws -> punctum/1`                      | K1    | retired |
| `climacus with two notes, delete n1: throws -> punctum/1`                      | K1    | retired |
| `bistropha with duplicate IDs, delete d: unchanged -> removed`                 | N     | kept    |
| `podatus with duplicate IDs, delete d: punctum/1 -> removed`                   | N     | kept    |
| `scandicus with duplicate first IDs, delete d: podatus/2 -> punctum/1`         | N     | kept    |
| `scandicus with duplicate outer IDs, delete d: podatus/2 -> punctum/1`         | N     | kept    |
| `torculus with duplicate outer IDs, delete d: clivis/2 -> punctum/1`           | N     | kept    |
| `climacus with duplicate IDs, delete e: unchanged -> clivis/2`                 | N     | kept    |
| `pes subpunctis with duplicate IDs, delete d: unchanged -> clivis/2`           | N     | kept    |
| `torculus resupinus with duplicate IDs, delete d: unchanged -> podatus/2`      | N     | kept    |

### Persistence pins

- Bytes: every bundled byte hash and every v10 encoding hash of the
  one-fixture-per-version pin is unchanged and compared directly.
- Decoded JSON: the ten decoded hashes are compared through
  `figureShapedDocument` (`persistence/figure-projection-test-support.ts`).
  It writes each decoded group as `{ id, kind, notes, liquescence? }`, in
  the CN-3b reader's key order, with the kind from `oracleKind`, which tries
  every kind through the figure-level `isValidNeume`. It does not use the
  encoder, `neumeFigure` or `classifyContour`. All ten match the CN-3b
  values, and none was regenerated.
- Layout hashes, the wire inventory and the 99 reader rows are unchanged.

### CN-3d verification

At `6b5651c` with its docs commit:

- **Checks.** `format:check`, `lint`, `build` and `git diff --check` pass.
- **Vitest.** 137 files and 3,088 tests pass. Retirements and new tests are
  accounted for above.
- **Pins.** Every command-family, supplemental, deletion, layout and byte
  pin is unchanged, and so are the 99 reader error rows. The ten decoded
  hashes match through the projection. The encoder changes are listed above.
- **Full Playwright (Chromium and Firefox).** 1,212 passed and 6 skipped
  (the Chromium-only cases under Firefox, as at the base). Exit 0.
- **Geometry baseline.** Against `36f629c` (tree-identical to master
  `e98d3c0`): 295,090 cases on each side, identical key sets, 0
  baseline-only, 0 candidate-only, 0 changed. Result: IDENTICAL.
- **Documentation.** Every relative link and anchor in the 175 Markdown
  files resolves. The audit's SHA-256 is unchanged
  (`fb9791b2…a32d16f`).
- **Hosted CI.** Recorded in the PR.

### CN-3d review refinements

Independent review of `968806a` found no valid-domain regression. It asked
for five narrow corrections, made here without reopening the design. The
classifier, the figure validator, the notation rules, the tuple bound and
native v10 are unchanged. Every new regression test below fails at
`968806a` (9 failures in 160 tests across the four files) and passes after
the change.

1. **Deletion of an unclassifiable group.** `normalizeNeumeAfterNoteDeletion`
   now checks the original contour before the empty-survivor return. An
   unsupported four-note unison whose notes all share one ID was removed;
   it is now returned unchanged (plan 4.1). Recognised contours with
   duplicate IDs keep their policy. Regression: "returns an unsupported
   contour with duplicate IDs unchanged, even when no note would survive"
   (deletion-normalization), which also pins a Bistropha with one shared ID
   as still removed.
2. **Strict own keys.** The encoder's group shape now checks
   `Reflect.ownKeys`, so non-enumerable and symbol keys count. The wire
   entry is built from the allowed keys explicitly. The old spread dropped
   a non-enumerable `liquescence`, which this also corrects. The wire
   reader's shape check is unchanged. Regressions (stored-kind-boundary,
   "encode checks every own key of an in-memory group"):
   - "a non-enumerable own kind: no bytes"
   - "a non-enumerable own kind: undefined: no bytes"
   - "a non-enumerable ordinary property: no bytes"
   - "a symbol-keyed property: no bytes"
   - "keeps the document-level precedence of the field rejection" (a clef
     error still comes first; a duplicate ID never reaches the fields
     rejection)
   - "passes on an allowed field that is present but not enumerable" (the
     bytes equal those of the enumerable form)
3. **Encoder precedence.** For a group with no figure the encoder now
   checks notes, then the group ID, then the contour, as the reader does.
   Regressions: "unsupported contour and blank ID", "unsupported contour
   and a non-text ID" (exact messages `IDs must be nonblank.` and
   `Expected text.`), with "malformed note and blank ID: the note first"
   and "unsupported contour alone" as controls. Each message equals the
   CN-3c encoder's for the same notes stored as a Torculus.
   - **Reported difference, not preservable.** With an appearance on an
     unsupported contour, the CN-3c reader ran its kind-keyed appearance
     check first: stored as a Torculus with `diminutive`, an unknown value
     or an own `undefined`, it failed with `Only a Podatus or Clivis may be
liquescent.`. A group has no kind to key that check, so CN-3d reports
     the contour message. No kind is invented. Pinned by "malformed
     appearance and unsupported contour: the contour (reported)".
4. **Malformed appearance in `updateNeumeLiquescence`.** Characterized
   against `36f629c` for three groups and every value:
   - A Clivis with `augmentative-descending`: CN-3c cleared it (value
     undefined) or replaced it with `diminutive`. CN-3d leaves it
     unchanged.
   - A Podatus with an unknown value: CN-3c cleared it or replaced it with
     either value. CN-3d leaves it unchanged.
   - A Podatus with an own `liquescence: undefined`: CN-3c set either value
     and left the clear unchanged. CN-3d leaves it unchanged.
   - A Torculus with `diminutive`: unchanged in both.

   The disposition is rejection, as accepted in principle. No repair path
   was added. Pinned by "leaves … unchanged for every value (no repair)"
   (intent-constructors, 3 rows). **Playback** differs too: CN-3c played
   all four groups, reading pitches only, and CN-3d reports
   `invalid-score`. Pinned by "rejects … as an invalid score"
   (proofreading-performance, the Clivis and Torculus rows). These are
   the only further malformed-input differences found.

5. **N postcondition.** Each of the 39 N comparisons whose subject
   normalizes now also requires `validateGroup(group).figure` to be
   non-null. All 39 pass, with the same 8 difference rows. The frozen
   reference, the inventory and the digest are untouched.

Verification at the refinement head:

- `format:check`, `lint`, `build` and `git diff --check` pass.
- 137 files and 3,105 tests pass (17 new).
- Every pin is unchanged: valid-domain, command-family, supplemental, the
  143,909-case digest and its certification, the 39 N comparisons and 8
  rows, the persistence byte and decoded hashes, and the 99 reader rows.

## CN-3e: retirement and closeout

The owner accepted the revised CN-3d head (`862dd0a`), its three documented
malformed-input differences and the CN-3d equivalence evidence for decision
O4 and plan 7.4 step 4. PR #178 merged as `2bed56c`, which is
tree-identical to `862dd0a`. CN-3e retires the frozen CN-1b reference and
closes CN-3. It changes tests and documentation only.

**What the CN-3d verification covered.** The full Playwright run, the
geometry comparison and the link and checksum checks of the
[CN-3d verification](#cn-3d-verification) ran at `6b5651c` and its docs
commits. At the revised head `862dd0a` only the code tier, the unit suite and
hosted CI ran (see [the refinements](#cn-3d-review-refinements)). CN-3e
reruns the full browser suite and the geometry comparison against the merged
CN-3d, so both are now complete for the final state.

### Retired (plan 7.4 step 5)

All of it is in `src/editor/domain/deletion-normalization.test.ts`. The
frozen reference never lived anywhere else.

- **The frozen implementation:** `legacyNormalizeNeumeAfterNoteDeletion` and
  its two helpers, `normalizeCompoundSurvivors` and
  `normalizePesSubpunctisSurvivors`. These are the production function as it
  stood at `85eb637`, kept verbatim until now.
- **Reference-only helpers:** `Reference`, `reference`, `difference`,
  `attempt`, `run`, `describeCase`, `outcomeOf` and `deletionLine`. The
  digest test used `deletionLine` to write the reference's certified line.
- **Comparisons:**
  - the 143,909 reference agreements of the valid inventory;
  - the reference's line certification in the digest test, which compared
    every line;
  - the reference half of each of the 17 named cases;
  - the 39 N comparisons, with `expectedMalformedDifferences`. Their 8
    rows are recorded below and in the [CN-3d record](#frozen-reference-plan-7).
- **Imports** used only by the frozen implementation:
  `isCompoundDirectionalKind`, `monotonicNotes`, `pesSubpunctisNotes`,
  `ClivisNeume`, `PodatusNeume`, `PunctumNeume` and `hasValidNoteForms`.

**Tests.** The suite has the same number of tests before and after: 24 in the
file, 3,105 in the suite. The reference's retirement removes no test by
count, because its comparisons ran inside tests that keep their own
assertions.

| Before (CN-3d)                                                                       | CN-3e                                                                                                                                                                                                                                                                                                                                                       |
| ------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| "reports the N malformed-input differences (39 comparisons)"                         | **Retired.** Its subject-side checks (no throw, never unclassifiable, `validateGroup` on any new group: CN-3d review, point 5) stay as **"keeps duplicate-ID groups robust (25 deletions)"**, a new test over the same 25 duplicate-ID deletions. The other 14 N deletions (authored notation) were already in the K2 and authored-notation robustness test |
| "agrees exactly on every deletion of every valid inventory neume"                    | **Renamed** "reaches exactly the recorded transitions on every deletion of every valid inventory neume". The reference comparison is removed. The 143,909 count, the transition table and the absent-ID set are unchanged, and the subject must reach them                                                                                                  |
| "pins one digest per source variant, certified case by case by the frozen reference" | **Renamed** "pins one digest per source variant". The certification is removed. Pins, generator, input-kind check, immutability and postconditions are unchanged                                                                                                                                                                                            |
| "classifies the malformed sample as recorded (34 inputs, 134 comparisons)"           | **Renamed** "… (34 inputs, 134 deletions)". The counts are unchanged                                                                                                                                                                                                                                                                                        |
| The 17 named policy cases                                                            | **Same names.** Each loses its reference half; the subject's assertions are unchanged                                                                                                                                                                                                                                                                       |

The describe block "CN-1b deletion normalization: production versus frozen
reference" is renamed "CN-1b deletion normalization over the shared
inventory". Every other test is unchanged, including "returns an unsupported
contour with duplicate IDs unchanged…" and "keeps K2 and authored-notation
groups robust…".

### Kept, and why

**Permanent regression evidence.** The plan 7.4 step 5 items below are
byte-identical between `2bed56c` and the CN-3e head, checked block by block:

- `pinnedDeletionOutcomes`, the 22 per-variant SHA-256 values and counts
  plus the total;
- `buildInventory` with its windows and mark realizations;
- `deletionIds`, `sourceOf` and `expectedSources`;
- `expectedTransitions`;
- the 17 named cases;
- `deletionPostconditions`, the identity, own-key, validity and
  directional checks;
- `subjectLine`;
- the deep-freeze immutability.

The following stay for the robustness tests, also unchanged:

- `malformedSample`, `malformedClass` and `malformedGroup`;
- `expectedMalformedRobustness`;
- the CN-3d review regression.

**The group-level outcome classifier.** `runSubject`, `SubjectOutcome` and
`subjectOutcomeOf` were introduced in 7.1 as the adapter's subject half.
They are kept, unchanged and redocumented. They classify one deletion of the
production function; no comparison uses them now. The robustness tests and
the transition table read the subject through them.

**Not transitional, so not removed:**

- the fixture constructors (`neume-test-support.ts`);
- the persistence compatibility projection (`figureShapedDocument`), which
  keeps the CN-3b decoded hashes comparable without regenerating them;
- `outcome-digest-test-support.ts`, which the command-family pins share;
- the derived-figure APIs (`neumeFigure`, `validateGroup`, `figureAs`,
  `groupOfFigure`).

**Already retired.** `legacyMapNeumeNotes` was deleted in CN-3c (`7be3b96`).
`git log --diff-filter=D` shows its file, and no source mentions it. No
other migration adapter exists: `src/` has no comment or helper marked
transitional or for CN-3e.

**No kind-bearing figure is stored.**

- `NoteGroup` declares `kind?: never`, and the CN-3d kind-read probe, rerun
  at the CN-3e head, finds 0 reads.
- Production has no `as unknown`, `as never`, `as NoteGroup`,
  `as ChantDocument` or `as Neume` cast.
- The encoder rejects any own `kind` at run time.

### Historical evidence (record only)

None of this runs anymore. The last commits that ran the reference were:

- `36f629c`: all 134 malformed comparisons;
- `2bed56c` (`862dd0a`): the 143,909 valid agreements, the 17 named cases,
  the digest certification and the 39 N comparisons.

At those commits the reference agreed on every valid deletion. The 21
CN-1b malformed difference rows are in the
[CN-3d record](#frozen-reference-plan-7): 11 K1 and 2 K2 rows retired in
CN-3d, and 8 N duplicate-ID rows retired here. The 8 N rows, verbatim
(reference → subject):

- `bistropha with duplicate IDs, delete d: unchanged -> removed`
- `podatus with duplicate IDs, delete d: punctum/1 -> removed`
- `scandicus with duplicate first IDs, delete d: podatus/2 -> punctum/1`
- `scandicus with duplicate outer IDs, delete d: podatus/2 -> punctum/1`
- `torculus with duplicate outer IDs, delete d: clivis/2 -> punctum/1`
- `climacus with duplicate IDs, delete e: unchanged -> clivis/2`
- `pes subpunctis with duplicate IDs, delete d: unchanged -> clivis/2`
- `torculus resupinus with duplicate IDs, delete d: unchanged -> podatus/2`

### Future limitations

Each of these needs its own decision. CN-3 does not address them:

- The one-to-five bound and the 14 figures stay.
- A group with no current figure is outside the valid domain.
- Issue #163 (sparse arrays in `isValidNeume`) is open and untouched.
- A deletion-policy change must follow plan 7.3, "Changing the policy
  later". There is no oracle to certify a new digest, so the owning guide,
  the transition table or a named case must state the change, and the PR
  must carry the outcome-line diff.

### CN-3e verification

Against the merged CN-3d `2bed56c`, at the CN-3e test commit `a859d58`
(tests only) with the documentation of this record:

- **Production.** No production source changed: the `src` diff is the one
  test file. The production bundle (`npm run build`, 4 files) is
  byte-identical, by SHA-256, to `2bed56c`'s.
- **Checks.** `format:check`, `lint`, `build` and `git diff --check` pass.
- **Vitest.** 137 files and 3,105 tests pass, the same count as `2bed56c`
  (see Tests above).
  - A first full run overlapped the Playwright run. Under that load,
    `classify-contour.test.ts` ("classifies every accepted decoration…")
    and `extended-scandicus-climacus-geometry.test.ts` (the `[2,3,4,5,6]`
    episema-mask test) failed; their messages were not captured.
  - Both files then passed alone (70 tests), and a full run on an idle
    machine passed. Neither file is touched by CN-3e.
- **Pins.** Every permanent pin passes with unchanged values. No value was
  regenerated. The suites are command-family, supplemental, deletion
  (digest, transitions, named cases), CN-2 structural contracts, persistence
  baseline (bytes, decoded hashes through the projection, reader and
  encoder matrices, layout hashes) and the stored-kind boundary, with
  `layout-chant`: 7 files, 162 tests.
- **Full Playwright (Chromium and Firefox).** 1,212 passed and 6 skipped
  (the Chromium-only cases under Firefox). Exit 0.
- **Geometry baseline.** `2bed56c` against `a859d58`: 295,090 cases on each
  side, identical key sets, 0 baseline-only, 0 candidate-only, 0 changed.
  Result: IDENTICAL.
- **Documentation.** Every relative link and anchor in the 175 Markdown
  files resolves. The audit's SHA-256 is unchanged (`fb9791b2…a32d16f`).
- **Hosted CI.** Recorded in the PR.

## CN-4a: resolver, supplemental pins and ADR 0030

2026-12-19. Against the CN-4 base `7599739` (PR #185), on
`feat/cn-4a-engraving-resolver`:

- `736f092` (tests only): the supplemental geometry pins, captured before
  any other CN-4 change;
- `2543b26`: the construction types, `resolveEngraving` and
  `engravingRequestFor` under `src/editor/layout/engraving/`, with their
  tests;
- this record, the proposed
  [ADR 0030](../../adrs/0030-resolve-neume-engraving-as-explicit-constructions.md)
  and the status lines;
- the owner's review refinement of PR #186 at `e3f9f3a`: exhaustive valid
  five-note mark coverage, a qualified resolver contract and the CN-4c
  partitioning note (see "Review refinement" below).

### Supplemental geometry pins

`src/editor/layout/supplemental-geometry-pins.test.ts`, through
`geometryKindFor` and `buildNeumeGeometry` (the body only for staffless
icons). Each case is one line: its key, then the exact `JSON.stringify`
output, property order included, or `throw` with the message. Each group
pins its case count, its throw count (0 in every group) and the SHA-256 of
its lines in order. The values were captured from the unchanged production
pipeline at the test commit, before the resolver existed; the six
supplement pins added in the review refinement were captured the same way,
with production source still identical to `7599739`.

| Group             | Cases  | Contents                                                                                                                                                                                                                                    |
| ----------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Accidentals       | 312    | Prefix flat and natural, a note-attached flat on each note, and prefix plus last note; first positions −4 and 1, steps −1 to 1, so ledger overhang and translation rebuilds occur                                                           |
| Ledgers           | 564    | First positions −6, −4, 8 and 10, steps −2 to 2                                                                                                                                                                                             |
| Staffless icons   | 452    | Punctum icon inputs; every graphical palette and family-menu entry through its entry pitches and appearance, including the quilismatic forms; the Virga and Inclinatum icons; the body of every valid figure at first positions −3, 0 and 7 |
| Alternate origins | 156    | `leftX` 0, 17.25, 333.5 × `bottomStaffY` 0, 257.5                                                                                                                                                                                           |
| Mark subsets      | 19,846 | 26 pins: every four- and five-note family, steps of 1 and of 2, from first position 1; five-note figures in two pins each (pairwise and supplement)                                                                                         |
| Larger intervals  | 498    | Steps ±4 to ±6 from first position 1; the widest bundled interval is 4                                                                                                                                                                      |

Mark subsets cover every **valid** combination for these figures; the
baseline itself keeps only none, all, each single note and the final two.
Candidates use only the mora masks `moraChoices` offers (none or the final
note, for every four- and five-note family), crossed with every horizontal
and vertical episema subset; `figureAs` stays the validity authority.

- Four-note figures: one pin per family and step, 512 valid cases each.
- Five-note figures: 2,048 valid cases per family and step, in two pins.
  `pairwise` (1,152 lines, captured first) crosses the subsets of each pair
  of marks with the third absent, so it reaches 65 combinations twice; the
  duplicate lines stay, so its digest stays as captured. `supplement` (961
  lines) pins the rest: a final-note mora with both a horizontal and a
  vertical episema. A coverage test per family and step asserts the
  duplicate count, that the two pins share no case, and that together they
  are exactly the full valid crossing.

Each test runs in under 120 ms locally (37 tests). Temporary production
edits, made and reverted, confirmed the pins detect change: swapping two
property assignments in `shared.ts` (geometry values unchanged, property
order changed) failed every pin (25, and later all 31), and widening the
repeated-head band by 0.5 failed the 4 groups that contain repeated heads.

#### Review refinement: five-note mark coverage

The first version crossed all 32 mora masks for five-note figures, most of
them invalid, and crossed marks with form candidates that were already
invalid. Generating the full crossing that way took about 650 ms per test
before any geometry was built, and a first full-crossing attempt with
geometry timed out at 36 s, so five-note figures were reduced to pairwise
crossing. Measured at `e3f9f3a`, per five-note family and step: 1 valid
contour, 1,152 pairwise lines with 1,087 distinct, 2,048 valid
combinations in all, 961 of them missing.

The refinement:

- generates only the legal mora masks (`moraMasks`, from `moraChoices` and
  `moraIndexes`), 2,048 candidates per contour instead of 32,768;
- crosses marks only with form sets `figureAs` accepts unmarked (form
  validity depends only on kind, index and note count);
- keeps every captured pin: each generator keeps its original order and
  only skips candidates `figureAs` rejected, so all 25 earlier digests are
  unchanged;
- adds the six supplement pins and six coverage tests.

### Resolver and invariants

`resolveEngraving` mirrors the geometry dispatcher's precedence and guards:
liquescence, then an authored form (with the same validation and error
messages), then the contour. It describes the final constructions of plan
section 5.1, composites included. No production module imports
`layout/engraving/`.

- **Inventory** (`engraving-inventory.test.ts`): the geometry baseline's
  candidate space without rhythmic marks (first positions −2, 0, 1, 3, 6;
  steps −3 to 3; liquescent appearances; each allowed single-note form),
  2,500 valid cases. Resolution does not read marks, which only narrow
  validity; a named test shows that.
  - I1: every case resolves; the case count and the count per profile are
    pinned (23 profiles).
  - I2, I3: spans are non-empty, contiguous, in order and cover every note;
    only the first part lacks a junction.
  - I4: a pinned junction table gives each junction's allowed part pairs and
    whether it also rules the preceding part's pointer ownership. Every
    junction occurs, only between its pairs. `resupinus-gap` is the only
    junction that leaves the preceding part's targets alone, as in
    `buildClimacusResupinus`.
  - I5: a pinned table gives each profile's shape per note count.
  - I6: shifting every pitch by −5 or +7 changes no construction.
  - I7: grouped by figure, contour signature and authored forms, cases
    resolve identically, except the Scandicus (1,1) versus fitted choice,
    which is checked against its interval rule.
  - Repeated heads: a named test checks current geometry gives every head,
    the first included, the 18-unit band of `repeated-head`.
- **Named cases** (`resolve-engraving.test.ts`): a full expected
  construction for every row of plan section 2.3 (25 cases), I8
  precedence, the authored-form guards, I9 purity on frozen input, and
  `engravingRequestFor`.
- Each inventory test runs in under 180 ms locally.

### Verification

- **Production.** No production source changed. `npm run build` output (4
  files) is byte-identical, by SHA-256, to the base's.
- **Checks.** `format:check`, `lint`, `build` and `git diff --check` pass.
- **Vitest.** 141 files and 3,218 tests pass (base: 138 files, 3,143 tests;
  the 75 added are 31 pins, 6 mark-coverage tests and 38 resolver tests).
  Rerun after the review refinement, with the build and bundle comparison
  below.
- **Pins.** Every existing pin passes with unchanged values; none was
  regenerated. No file under `src/editor/persistence/` changed.
- **Geometry baseline.** `7599739` against `2543b26`: 295,090 cases on each
  side, identical key sets, 0 changed, 0 baseline-only, 0 candidate-only.
  Result: IDENTICAL, exit 0.
- **Playwright.** Not run for CN-4a. Plan section 7.4 requires the full
  suite from CN-4b; the bundle is byte-identical.
- **Hosted CI.** Recorded in the PR.

## CN-4b: production geometry through resolution

2026-12-19. Against the CN-4a merge `886831e` (PR #186), on
`feat/cn-4b-route-geometry-through-resolution`:

- `474506a`: ADR 0030 recorded as Accepted (owner, final review of PR #186),
  before any production change;
- `b297e03`: the routing change;
- this record, the layout guide and the status lines.

### Change

- `buildNeumeGeometry` resolves the construction once per call, before the
  ledger-overhang and left-translation rebuilds, and draws the body with
  `buildConstructionBody` (`layout/engraving/build-construction-body.ts`) at
  each origin those rebuilds need.
- A one-part construction draws with its approved builder or recipe,
  unchanged, given all the positions: the five elements, and the fitted
  Scandicus, Torculus, Porrectus flexus, the quilismatic, authored and
  liquescent constructions.
- The eight composite profiles are executed transitionally by their current
  recipes (repeated heads, the (1,1) Scandicus, both extended Scandicus
  profiles, Pes subpunctis, Scandicus flexus, Torculus resupinus, Climacus
  resupinus). No composite is executed part by part (CN-4c).
- Execution dispatches on the profile, not on the number of parts, so input
  outside the contract keeps its previous recipe too. For example, a
  Bistropha with one position resolves to one part, but its profile still
  selects the repeated-heads recipe and its 18-unit band.
- Precedence and the authored-form guards now exist only in resolution, with
  the same messages. `buildAuthoredGeometry`, whose only caller was the
  dispatcher, is removed; `neumes/authored-forms.ts` keeps its path and
  exports its three drawing functions (`buildVirga`, `buildInclinatum`,
  `buildQuilismaticFigure`), whose own guards are unchanged.
- The façade (`buildNeumeGeometry`, `buildNeumeBodyGeometry` and every
  re-export of `neume-geometry.ts`) and every recipe module path are
  unchanged. The resolver's types, profiles and junction tables are
  unchanged; their tests pass without edits.
- `build-construction-body.test.ts` (3 tests) pins, through the façade, the
  authored-form guard messages and the recipe's quilisma guard, liquescent
  precedence over a form, and the out-of-contract recipe choice. The same
  file also passes against the pre-CN-4b production code (`474506a`), so it
  pins existing behavior.

### Equivalence

- **Geometry baseline.** Unchanged dump and enumeration. `886831e` against
  `b297e03`: 295,090 cases on each side, identical key sets, 0 changed,
  0 baseline-only, 0 candidate-only, 0 exceptions; Result: IDENTICAL, exit 0. `7599739` (the CN-4 base) against `b297e03`: 295,090 cases, 0 changed;
  Result: IDENTICAL.
- **Supplemental pins.** All 37 tests of `supplemental-geometry-pins.test.ts`
  pass with their CN-4a values (31 pins, 6 coverage tests). None was
  regenerated.
- **Existing pins and assertions.** None edited. The persistence baseline
  (bundled bytes and layout hashes), command family, supplemental command,
  deletion digest and stored-kind boundary suites pass unchanged. No file
  under `src/editor/persistence/` changed (native v10).

### Performance

Local, on one machine, Dies Irae (457 neumes) laid out with the
deterministic measurer of the persistence baseline; each run warms up 20
layouts, then takes the median of 15 rounds of 10 layouts.

- Direct cost: one layout resolves 1,193 times, at about 77 ns each, so
  resolution adds about 0.09 ms per layout.
- Old (`474506a`) and new (`b297e03`), each from its own worktree, 8
  alternating rounds with the order swapped each round: median of medians
  14.88 ms old (range 13.58–15.93) and 14.59 ms new (range 13.91–15.93). No
  measurable difference.
- A first comparison ran the old code from a worktree and the new code from
  the main checkout: 14.55 ms against 15.26 ms. The identical-worktree runs
  above show that gap came from the setup, not the code.
- Layout suites, median of 7 runs of the three files, before → after:
  `layout-chant` 45 → 40 ms, `multi-system-layout` 29 → 34 ms,
  `word-corpus` 154 → 150 ms. These are within run-to-run noise (minimums
  34/23, 26/29, 136/128 ms).
- The geometry baseline dump took 22.56 s at `886831e` and 22.91 s at
  `b297e03`.
- Hosted durations are recorded in the PR.

### Verification

- **Checks.** `format:check`, `lint`, `build` and `git diff --check` pass.
- **Vitest.** 142 files and 3,221 tests pass (CN-4a merge: 141 files, 3,218
  tests; the 3 added are `build-construction-body.test.ts`).
- **Full Playwright (Chromium and Firefox).** 1,238 passed and 6 skipped
  (the Chromium-only cases under Firefox), no flaky or failed tests, exit 0.
  This includes the TX-1 note-entry preview, family-menu icons, compound
  directional, extended Scandicus and Climacus, Pes subpunctis, liquescent,
  vertical-episema, ledger and pointer-ownership specs.
- **Production bundle.** Changes, as expected: production now imports
  resolution. Equivalence rests on the baseline and the pins above.
- **Documentation.** Every relative link and anchor in the 178 Markdown
  files resolves.
- **Hosted CI.** Recorded in the PR.

## CN-4c: composites drawn part by part

2026-12-19. Against the CN-4b merge `22c48c8` (PR #187), on
`feat/cn-4c-execute-composites-part-by-part`: one commit per composite
family, as planned, then a junction-table test and this record.

### Change

- `buildConstructionBody` now draws every composite from its resolved
  construction. It draws the first part with its approved builder at the
  neume's left edge (`engraving/draw-part.ts`), then each later part by its
  junction (`engraving/junctions.ts`). It finishes with notes and ink in part
  order and the construction's lyric anchor: the first part's, or the centre
  of all heads. The CN-4b transitional dispatcher is gone, and no
  profile-specific composite recipe remains. One-part constructions are
  unchanged: the elements and the specialized constructions (the fitted
  Scandicus, Torculus, Porrectus flexus, the quilismatic, authored and
  liquescent figures) draw with their approved recipes.
- **Junctions.** Seven separate functions, one per rule of plan section 2.5,
  are moved from their recipes with the same expressions and order of
  operations. Junctions are not consolidated. A junction receives the part,
  its index, whether it is the last part, the parts built so far and the
  neume's frame. It may rule earlier parts by replacing their entry, or,
  for the (1,1) Scandicus's in-place assignments, by editing them.
  - `repeated-head`: head `i` at `leftX + 18 i`. It assigns the 18-unit band
    to both heads; assignment is idempotent, so the first head is covered.
  - `scandicus-adjacent-pes`: the Podatus at `x + 12`. It applies the
    Scandicus ownership steps 1 and 2, then step 3. Steps 1 and 2 are now one
    named helper (`assignScandicusColumns`), and step 3 another
    (`splitScandicusUpperPair`), shared with the fitted Scandicus as the plan
    requires.
  - `staircase-column`: part `i` at `leftX + 12 i`. Each part is clamped once
    to its column band with the original single expression, and the first
    junction also clamps the first part. Clamping twice, or deriving a band
    edge from the next column's origin, would not be exact in floating
    point (`(leftX + 12c) + 12` and `leftX + 12(c + 1)` can differ in the
    last place), so the original expressions are kept.
  - `subpunctis-tail`: the diamonds in the neume's frame, after the apex
    (the preceding part's last pitch). The cut is measured from the Podatus
    column edge and clamps the Podatus targets.
  - `flexus-column`, `resupinus-stem`, `resupinus-gap`: through the recipe's
    `clipTarget`, now exported from `compound-directional.ts`, with its
    four-pitch guard.
- **Partitioning.** `extendedScandicusElements` moved to
  `engraving/extended-scandicus-partition.ts`, so construction partitioning
  belongs to resolution. Rhythmic-sign placement (`note-modifiers.ts`) still
  calls it by note count until CN-4d; no cycle results (the module imports
  nothing).
- **Removed recipes:** `buildRepeatedNotes` (`neumes/repeated-notes.ts`),
  `buildExtendedScandicus` (`neumes/scandicus-extended.ts`),
  `buildPesSubpunctis` (`neumes/pes-subpunctis.ts`), the (1,1) branch of
  `buildScandicusOrTorculus` (which now rejects (1,1) input),
  `buildTorculusResupinus`, `buildScandicusFlexus`,
  `buildClimacusResupinus` and the `buildCompoundDirectional` dispatcher.
  `compound-directional.ts` keeps the specialized Porrectus flexus, exported
  as `buildPorrectusFlexus`.
- **Kept guards:** the Pes subpunctis guard message (in its junction) and
  the four-pitch guard of the compound directional neumes (in their
  junctions). Input outside the contract that a recipe handled before may
  now throw a different message, or draw only its resolved parts.
- **One assertion restated.** The CN-4b test "keeps each figure on its
  recipe outside the contract" pinned transitional dispatch for a malformed
  one-position Bistropha, which kept the 18-unit band. Under part-wise
  execution that request resolves to one Punctum part with no junction, so
  it draws as that Punctum. The test now states this ("draws only the
  resolved parts outside the contract"). It is the only assertion changed,
  and it lies outside the valid domain.
- **New test.** `engraving-inventory.test.ts` checks the pinned junction
  table against execution. For one case per junction, the preceding part's
  targets in the composite differ from that part drawn alone exactly where
  `rulesPreceding` is true, that is, for every junction except
  `resupinus-gap`.

### Equivalence, per family commit

After each family commit: the supplemental pins (37 tests), the full Vitest
suite (142 files, 3,221 tests) and the unchanged geometry baseline against
the CN-4 base `7599739` and the CN-4b merge `22c48c8`. Every baseline run
compared 295,090 cases on each side, with identical key sets, 0 changed,
0 baseline-only, 0 candidate-only and 0 exceptions. Result: IDENTICAL, exit 0.

| Family             | Commit    | Pins  | Vitest       | Baseline vs `7599739` | Baseline vs `22c48c8` |
| ------------------ | --------- | ----- | ------------ | --------------------- | --------------------- |
| Repeated heads     | `34a2bf8` | 37/37 | 3,221 passed | IDENTICAL             | IDENTICAL             |
| (1,1) Scandicus    | `d2814c1` | 37/37 | 3,221 passed | IDENTICAL             | IDENTICAL             |
| Extended Scandicus | `bd5da80` | 37/37 | 3,221 passed | IDENTICAL             | IDENTICAL             |
| Pes subpunctis     | `e583939` | 37/37 | 3,221 passed | IDENTICAL             | IDENTICAL             |
| Scandicus flexus   | `97393e4` | 37/37 | 3,221 passed | IDENTICAL             | IDENTICAL             |
| Torculus resupinus | `3d2c224` | 37/37 | 3,221 passed | IDENTICAL             | IDENTICAL             |
| Climacus resupinus | `e02ff43` | 37/37 | 3,221 passed | IDENTICAL             | IDENTICAL             |

No existing pin was regenerated. No file under `src/editor/persistence/`
changed (native v10).

### Performance

All local, one machine, measured the same way as for CN-4b.

- Dies Irae layout, old (`22c48c8`) and new (`bcc37be`), each from its own
  worktree, 8 alternating rounds with the order swapped each round: median
  of medians 15.23 ms old (range 13.55–15.86) and 15.38 ms new (range
  13.34–16.27). No measurable difference.
- Layout suites, from matching worktrees, two alternating sessions of 7
  runs, old → new medians: `layout-chant` 40 → 41 and 42 → 42 ms,
  `multi-system-layout` 30 → 31 and 30 → 31 ms, `word-corpus` 150 → 150 and
  160 → 166 ms. Within run-to-run noise.
- Geometry baseline dump, across the 14 per-family runs: 22.6–23.7 s for
  the references and 22.6–24.1 s for the CN-4c commits. Against `7599739`,
  the final family commit took 22.89 s and the base 22.91 s.
- Hosted durations are recorded in the PR.

### Verification

- **Checks.** `format:check`, `lint`, `build` and `git diff --check` pass.
- **Vitest.** 142 files and 3,222 tests pass (CN-4b merge: 142 files, 3,221;
  the junction-table test is added, and one test is restated).
- **Full Playwright (Chromium and Firefox)** at `bcc37be`:
  - First run: 1,237 passed, 6 skipped and 1 failed. The failure was a 30 s
    test timeout in `dynamic-vertical-layout.spec.ts:1114` (Chromium,
    1440px, "adjacent extreme systems"), stalled on clicking "Close note
    properties". The same test passed at 320px in Chromium and at both
    widths in Firefox in that run.
  - Isolated, `--repeat-each=10`: 20/20 on CN-4c and 20/20 on the CN-4b
    merge `22c48c8`.
  - Second full run: 1,238 passed and 6 skipped, exit 0.
  - Filed as issue #188, root cause unconfirmed, with a narrowly scoped
    exception recorded in the PR. No skip, `test.fail()`, retry or timeout
    change.
- **Documentation.** Every relative link and anchor resolves.
- **Hosted CI.** Recorded in the PR.

## CN-4d: vertical-episema obstacles from construction facts

2026-12-19. Against the CN-4c merge `3819925` (PR #189), on
`feat/cn-4d-obstacles-from-construction-facts`.

### Inventory before the change

Before production changed, the current `verticalObstacles` was audited and
its output recorded (below). The list is every note's head region, then
shafts (1.5 units wide), by kind:

| Construction (profile)                                    | Shafts, in order                                                                                     |
| --------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Punctum, authored inclinatum, epiphonus, augmentative pes | none                                                                                                 |
| Authored virga                                            | right queue, head to ink bottom                                                                      |
| Cephalicus                                                | left stem, head to ink bottom                                                                        |
| Podatus, quilismatic Podatus                              | the join                                                                                             |
| Clivis                                                    | left stem at the ink's left edge, head to ink bottom; the join                                       |
| Porrectus                                                 | left stem as for Clivis; the final ascent (the ribbon is covered by its heads)                       |
| Porrectus flexus                                          | left stem; the final ascent; the final descent                                                       |
| Torculus, fitted Scandicus, quilismatic Scandicus         | each adjacent join                                                                                   |
| (1,1) Scandicus (Punctum + Pes)                           | Punctum-to-Podatus join; the Podatus join (no join is painted between them; the partition keeps one) |
| Climacus, Climacus resupinus                              | the first note's right queue, 27 units; the detached Punctum adds nothing                            |
| Extended Scandicus                                        | each staircase Podatus join; none between parts                                                      |
| Pes subpunctis                                            | the Podatus join; the diamonds add nothing                                                           |
| Scandicus flexus                                          | the Podatus join; the Clivis left stem at `clivisStemLength`; the Clivis join                        |
| Torculus resupinus                                        | the Porrectus stem from its first head's left edge down to the Punctum; the final ascent             |
| Bistropha, Tristropha                                     | none (equal pitches give zero-length joins)                                                          |

A join is the shaft between adjacent notes. An ascent sits on the lower
note's right edge, and a descent on the lower note's left edge. It runs
between their anchors.

### Change

- `layout/engraving/construction-obstacles.ts` derives the same list from
  the resolved construction: every head, then each part's shafts in part
  order, a later part's junction before the part.
  - **Parts** own their joins: Podatus, Clivis and Porrectus (final ascent)
    elements; the Climacus queue; the chained joins of the fitted, torculus
    and quilismatic constructions; the Porrectus flexus; the virga queue and
    the cephalicus stem.
  - **A left stem that begins the neume** (Clivis, Porrectus, Porrectus
    flexus) runs from the first note to the bottom of the neume's ink, as
    before.
  - **A later part's left stem belongs to its junction.** `flexus-column`
    gives the Clivis stem at its stem length, and `resupinus-stem` gives the
    Porrectus stem down to the Punctum.
  - **`scandicus-adjacent-pes`** keeps the conservative Punctum-to-Podatus
    join.
  - **No shaft:** `staircase-column`, `subpunctis-tail`, `resupinus-gap` and
    `repeated-head`.
- `addNoteModifiers` receives the construction that geometry already
  resolved. `verticalObstacles` and its kind branches are removed from
  `note-modifiers.ts`, together with its imports of
  `extendedScandicusElements` and `clivisStemLength`. The partition is now
  read only by resolution.
- **Unchanged:** mora rows, the Clivis first-note rule, the left-of-ink
  fallback, every placement candidate and clearance, and the rest of the
  sign-placement policy. No junction was consolidated, and no notation
  vocabulary was added.
- Both switches end in an exhaustiveness guard, so a new construction or
  junction must state its obstacles.

### Obstacle differential

A test-only harness, run during the milestone. CN-4e committed it, with
exact revisions, invocation and results, as
[`cn-4d-obstacle-differential/`](cn-4d-obstacle-differential/README.md):

- each revision is checked out in a disposable worktree;
- a probe line at the start of `addNoteModifiers` records the obstacle list
  of every call: the old `verticalObstacles(geometry, kind)` on master, the
  new `verticalObstacles(construction, geometry)` on the candidate, both on
  `{ ...geometry, bounds: getInkBounds(geometry.ink) }`, the same input
  that sign placement uses;
- each case's list is serialized with `JSON.stringify` and the two dumps
  are compared.

The cases:

- **Baseline enumeration.** The geometry baseline's whole enumeration
  (295,090 cases). It covers every kind and length, liquescence, each
  authored form on each note, and the mora, horizontal and vertical episema
  masks, which reach the left-translation rebuild.
- **Supplementary cases** (118,041):
  - each kind, length and liquescence, unmarked and with each valid
    authored form;
  - adjacent intervals −6 to +6;
  - first positions −6, −2, 0, 1, 3, 6 and 10 (ledgers above and below);
  - three origins: (50, 140), (0, 0) and (13.37, 211.5).

The results:

- **Master `3819925` against the CN-4d commit:** 413,131 comparison
  records each, one per case, with the same keys in the same order and 0
  differences. They hold 433,140 obstacle lists: 393,122 records with one
  list and 20,009 with two (a rebuild). None throws. The dumps are
  byte-identical, both SHA-256
  `dd36f4f2012eff63fa8f26984610d3c88a8cff81516deed0b202fc381fd9d296`.
  (PR #190 and the first version of this record called the 413,131
  records "obstacle lists"; CN-4e corrected the count.)
- **Negative control.** Emitting each part's shafts before its junction's
  changed 36,513 records: Torculus resupinus 17,766, Scandicus flexus
  17,766 and the (1,1) Scandicus 981. Those are exactly the three families
  whose junctions own shafts.

### Verification

- **Geometry baseline**, against `7599739` and `3819925`: 295,090 cases each,
  identical key sets, 0 changed, 0 baseline-only, 0 candidate-only and 0
  exceptions. Result: IDENTICAL, exit 0.
- **Supplemental pins:** 37/37. No existing pin was regenerated.
- **Vitest:** 142 files, 3,222 tests pass.
- **Persistence:** no file under `src/editor/persistence/` changed (native
  v10).
- **Standard checks:** `format:check`, `lint`, `build` and `git diff --check`
  pass. Every relative link and anchor resolves.
- **Full Playwright (Chromium and Firefox)** at `767392e`: 1,238 passed,
  6 skipped, exit 0. Issue #188 did not recur in this run, and it is not
  addressed here.
- **Performance**, local, measured as for CN-4c:
  - Dies Irae layout, old `3819925` against new `767392e`, 8 alternating
    worktree rounds: median of medians 15.46 ms old (13.85–16.92) and
    14.96 ms new (13.54–18.43). No measurable difference.
  - Layout suites, two alternating sessions of 7 runs, old → new medians:
    `layout-chant` 34 → 34 and 35 → 36 ms, `multi-system-layout` 29 → 30
    and 32 → 29 ms, `word-corpus` 165 → 152 and 160 → 157 ms. Within
    noise.
- **Hosted CI:** recorded in the PR.

## CN-4e: closeout

2026-12-19. Against the CN-4d merge `e49c7d0` (PR #190), on
`docs/cn-4e-closeout`. This is documentation and evidence only. Production
behavior is unchanged; the only source edit refreshes stale comments in
`resolve-engraving.ts`.

### Audit against ADR 0030

| ADR 0030 decision                                                                                                  | Finding                                                                                                                                                                                                                                                                                                         |
| ------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. A pure, typed resolution layer that alone chooses the construction                                              | `resolveEngraving` is pure (I9 tests). No recipe chooses a construction any more. The (1,1) interval test exists only in resolution, and `buildScandicusOrTorculus` rejects (1,1) input. Precedence and authored-form guards are in resolution (CN-4b).                                                         |
| 2. Parts are approved elements or specialized constructions                                                        | Six elements and the specialized constructions. Fitted, authored, liquescent and Porrectus-flexus constructions stay whole.                                                                                                                                                                                     |
| 3. One junction per existing rule, not merged; may rule earlier parts                                              | Seven junction functions, each moved unchanged. The CN-4c test checks the pinned `rulesPreceding` table against execution. Repeated heads band every head, the first included.                                                                                                                                  |
| 4. Profiles are derived identifiers, never persisted or rendered                                                   | `profile` is read only in `layout/engraving/` and its tests. No persistence, rendering, component or DOM code mentions it. Native v10 is unchanged (no file under `src/editor/persistence/` changed since `cc3fa01`).                                                                                           |
| 5. The resolver describes the final construction; execution may be transitional                                    | The transitional dispatcher (CN-4b) is gone since CN-4c. No composite recipe remains, and no profile-keyed dispatch replaced it.                                                                                                                                                                                |
| 6. Invariants are tested; execution equivalence by the baseline and pins                                           | I1–I9 each have a named test (`engraving-inventory.test.ts`, `resolve-engraving.test.ts`). I10 rests on the geometry baseline and the supplemental pins (below).                                                                                                                                                |
| 7. The public geometry façade keeps its signatures and path; internal helpers may evolve (amended at the closeout) | The façade `neume-geometry.ts` is unchanged since `cc3fa01`: `buildNeumeGeometry`, `buildNeumeBodyGeometry`, `NeumeGeometryOptions` and its re-exports. The internal helper changes the owner accepted are listed in decision 7 and under Deviations. Validation stays with `isValidNeume` and `validateGroup`. |

**Dependency boundaries.** A runtime import graph of `src/` (type-only
imports excluded) has no cycle.

- Resolution imports only the domain (`chant-document`, `note-forms`,
  `liquescence`), the partition, and the kind mapping in `neumes/shared.ts`.
- Execution imports the builders and recipes in `layout/neumes/`.
- `construction-obstacles.ts` imports the construction types, `shared.ts`
  and `clivisStemLength`.
- Nothing in `layout/engraving/` imports `note-modifiers.ts` or
  `neume-geometry.ts`. Those two are its only importers outside tests.

**Exports, `cc3fa01` to `e49c7d0`,** for every non-test module in
`src/editor/layout/`:

- **Removed:**
  - `buildAuthoredGeometry`;
  - the composite builders `buildCompoundDirectional`,
    `buildPesSubpunctis`, `buildRepeatedNotes` and `buildExtendedScandicus`,
    with their modules (except `compound-directional.ts`);
  - `extendedScandicusElements` at its old path. It moved to
    `layout/engraving/extended-scandicus-partition.ts`.
- **Added**, as helpers for resolution and execution:
  - `buildVirga`, `buildInclinatum` and `buildQuilismaticFigure`;
  - `buildPorrectusFlexus`, `fourPitches` and `clipTarget`;
  - `assignScandicusColumns` and `splitScandicusUpperPair`;
  - the `layout/engraving/` modules.
- **Signature changed:** only `addNoteModifiers`, which gained a fifth
  parameter, `construction` (CN-4d). Its only caller is `buildNeumeGeometry`.

### CN-4 acceptance criteria (plan section 11)

| Criterion                                                                | Met | Evidence                                                                                                     |
| ------------------------------------------------------------------------ | --- | ------------------------------------------------------------------------------------------------------------ |
| The construction layer exists, is pure, and alone chooses a construction | Yes | ADR audit, decisions 1 and 5                                                                                 |
| Every section 5.4 invariant is tested                                    | Yes | I1–I9 named tests; I10 by the baseline and pins                                                              |
| Section 7 passes at each milestone, with evidence recorded               | Yes | the CN-4a to CN-4d sections above and the final run below                                                    |
| ADR 0030 accepted; ADRs 0007 and 0029 unchanged                          | Yes | accepted 2026-12-19; `git diff cc3fa01..e49c7d0` is empty for ADRs 0007 and 0029                             |
| Issues #163 and #183 untouched                                           | Yes | both open, not referenced by any CN-4 change; #188 (filed in CN-4c) is also open and untouched               |
| Guides and ADRs updated in the same PRs as their contracts               | Yes | ADR 0030 in CN-4a, at acceptance (CN-4b) and in CN-4d; layout guide in CN-4b, CN-4c, CN-4d and this closeout |

### Deviations

The owner accepted these deviations:

1. **CN-4b:** `buildAuthoredGeometry` was removed, a narrow deviation from
   decision 7 and plan section 5.5. Construction selection and authored-form
   guards belong to resolution.
2. **CN-4c:** the malformed one-position Bistropha draws only its resolved
   Punctum. The CN-4b assertion was restated, and no special case preserves
   invalid-input engraving. Other malformed requests stay outside the
   valid-input contract, and their error messages may differ.
3. **CN-4c:** issue #188 (an intermittent Chromium timeout in an existing
   Playwright test) is a narrowly scoped exception. The root cause is
   unconfirmed, and master was not tested under equivalent full-suite load.
4. **CN-4c:**
   - the composite recipes and their modules were removed;
   - `extendedScandicusElements` moved to resolution;
   - `buildScandicusOrTorculus` rejects (1,1) input.
5. **CN-4d:** `addNoteModifiers` gained a `construction` parameter. Its
   only caller is the façade. PR #190 did not call this out; the CN-4e audit
   found it, and the owner accepted it in the review of PR #191.
6. **CN-4e:** the cumulative performance uncertainty (below) is waived as a
   CN-4 stop condition, without a profiling investigation.

In the review of PR #191, the owner amended ADR 0030 decision 7. The public
geometry façade keeps its signatures and module path; internal exported
helpers may evolve as responsibilities change. Deviations 1, 4 and 5 are
recorded in that decision. No obsolete function is restored, and there are
no compatibility wrappers.

### Limitations

- The CN-4d obstacle differential is milestone evidence pinned to two
  historical revisions
  ([`cn-4d-obstacle-differential/`](cn-4d-obstacle-differential/README.md)),
  not a routine gate. Routine coverage is the geometry baseline, the
  supplemental pins and the placement tests.
- The maintained geometry-baseline dump's `'!./**/*.test.ts'` glob exclusion
  does not take effect, so each dump also runs the 317 domain tests. Hashes
  are unaffected. The CN-4d harness excludes them; the maintained tool is
  left unchanged in this closeout and tracked in issue #192.
- **Out of scope for CN-4, as planned:**
  - the façade callers that pass a kind (C9);
  - the per-kind constants (C10);
  - liquescence folded into the geometry kind (C4);
  - the rule tables keyed by kind and note count.

  The parent plan lists them as
  [constraints carried from CN-4](../../plans/compositional-neume-architecture.md#constraints-carried-from-cn-4)
  for CN-5A.

### Final cumulative verification

These run against the original CN-4 baseline `cc3fa01` (the TX-1 closeout)
and the plan merge `7599739`. Production at `docs/cn-4e-closeout` equals
`e49c7d0`, apart from comments.

- **Geometry baseline**, `cc3fa01` and `7599739` against `e49c7d0`, and
  `cc3fa01` against this branch at `da0414b`, with the comment edits:
  295,090 cases on each side, identical key sets, 0 changed, 0
  baseline-only, 0 candidate-only and 0 exceptions. Result: IDENTICAL,
  exit 0.
- **Supplemental pins:** 37/37. They were captured in CN-4a against
  unchanged production, so they are cumulative. No existing pin was
  regenerated.
- **Obstacle differential:** rerun with the committed harness. Old
  `3819925` against `767392e` and against `e49c7d0` are byte-identical
  (SHA-256 `dd36f4f2…d296`, in full above). The comparison script exits 1
  on the negative-control dump.
- **Pre-CN-4 tests:** the only change since `cc3fa01` is one import path
  (`extended-scandicus-climacus-geometry.test.ts`). No pre-CN-4 assertion
  changed. The one restated assertion is in a CN-4b test (deviation 2).
- **Standard checks:** `format:check`, `lint`, `build` and
  `git diff --check` pass. `npm test`: 142 files, 3,222 tests. Every
  relative link and anchor resolves.
- **Full Playwright (Chromium and Firefox):** 1,238 passed, 6 skipped,
  exit 0.
- **Persistence:** nothing under `src/editor/persistence/` changed since
  `cc3fa01` (native v10).

**Performance, cumulative** (local, one machine). Dies Irae layout,
`cc3fa01` against `e49c7d0`, from separate worktrees, in alternating rounds
(each run reports the median and minimum of 15 timed samples):

| Session | Rounds | Median of run medians, old → new | Median of run minima, old → new |
| ------- | ------ | -------------------------------- | ------------------------------- |
| 1       | 8      | 14.68 → 15.16 ms                 | 12.95 → 12.95 ms                |
| 2       | 8      | 14.69 → 15.59 ms                 | 13.14 → 13.02 ms                |
| 3       | 16     | 14.61 → 15.16 ms                 | 13.09 → 13.07 ms                |

- **Medians:** consistently 3–6% higher in every session, an absolute
  difference of 0.48–0.90 ms.
- **Minimums:** unchanged.
- **Paired evidence:** inconclusive. The new revision is slower in 18 of
  32 rounds (one-sided sign test p ≈ 0.30), and each session's ranges
  overlap.
- **Per milestone:** the comparisons found no difference: CN-4b none,
  CN-4c +1%, CN-4d −3%.

So the difference is neither established as noise nor shown to be
performance equivalence. No practical interaction regression has been
established. The owner accepted this residual uncertainty and waived it
as a CN-4 stop condition, with no profiling investigation now (review of
PR #191).

The layout suites, local, two alternating sessions of 7 runs, old → new
medians: `layout-chant` 41 → 39 and 36 → 37 ms, `multi-system-layout`
32 → 31 and 39 → 32 ms, `word-corpus` 159 → 164 and 164 → 159 ms.

The hosted runs are dominated by runner variance:

| Hosted run                             | `layout-chant` | `multi-system-layout` | `word-corpus` |
| -------------------------------------- | -------------- | --------------------- | ------------- |
| CN-4a, production unchanged: `d78b4d1` | 66 ms          | 34 ms                 | 315 ms        |
| CN-4a, production unchanged: `886831e` | 59 ms          | 45 ms                 | 272 ms        |
| Master at `e49c7d0`                    | 36 ms          | 32 ms                 | 221 ms        |
