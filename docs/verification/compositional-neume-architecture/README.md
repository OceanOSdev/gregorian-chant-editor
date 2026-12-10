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
classifier. Results on 2026-12-09: 25 tests passed, about 1.5 s in total.

| Evidence                         | Inventory                                                                                                                                                                                                       | Result                                                                                                                                                             |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Signature inventory              | All 121 signatures of length 1–5, generated. Each is realized at 6 origins × 5 interval patterns (3,630 sequences × 14 kinds).                                                                                  | Per length 1/3/9/27/81 possible and 1/3/5/7/3 supported. 19 supported, 102 unsupported. Exact signature-to-kind table matched. No signature valid under two kinds. |
| Pitch window                     | Every sequence of 1–5 pitches over `[-4, -1, 0, 1, 3, 6, 10]`: 19,607 sequences × 14 kinds.                                                                                                                     | 1,883 valid (every kind at least 7 times), 17,724 valid under no kind. Classifier agreed on all. None valid twice.                                                 |
| Interval and transposition       | All 121 signatures at the 30 small-integer realizations, and at 7 large realizations from 2^53 to 2^1000.                                                                                                       | Invariant wherever the represented signature is the intended one. Validator agreement on every large realization, collapsed or not.                                |
| Decorated neumes                 | For each supported signature, every same-length kind × every allowed form × mora, episema and vertical-episema subsets × no, diminutive or augmentative-descending liquescence: 1,527,624 candidates.           | 10,816 accepted, all of the signature's own kind, all classified to it. Decoration never made another kind valid.                                                  |
| Bundled examples                 | All 10 `*.chant.json` files, 1,221 neumes: 880 Punctum, 120 Clivis, 88 Podatus, 65 Climacus, 26 Porrectus, 16 Pes subpunctis, 13 Scandicus, 7 Torculus, 2 each Bistropha, Torculus resupinus, Porrectus flexus. | Every neume classifies to its stored kind.                                                                                                                         |
| Unsupported lengths and contours | 0, 6 and 12 notes, and named unsupported 4- and 5-note contours.                                                                                                                                                | `null`. No kind validates any of them.                                                                                                                             |
| `undefined` entries              | Every incomplete pattern of 1–5 slots in 3 pitch shapes: 171 arrays.                                                                                                                                            | `null`, no throw. `isValidNeume` rejects every kind: agreement.                                                                                                    |
| Holes (sparse arrays)            | The same 171 patterns, as holes.                                                                                                                                                                                | Classifier: `null`, no throw. The validator diverges; see the finding below.                                                                                       |
| Purity                           | A proxy records property reads. Frozen input is used.                                                                                                                                                           | Only `staffPosition` is read. Input is unchanged.                                                                                                                  |

Precision. From 2^53, a +1 step can round back to the same value. Of the 121
unit-step realizations there, 56 keep their intended signature and 65
collapse. At 2^1000 a unit step is lost, so only the 5 all-unison signatures
survive. Realizations with 2, 256, 2^58, 2^60 or 2^999 steps keep all 121
signatures. The confirmed 2^60 → 2^61 Podatus classifies as `podatus`, and
`[-MAX_VALUE, MAX_VALUE, -MAX_VALUE, MAX_VALUE]` classifies as
`torculus-resupinus` in agreement with the validator.

### Finding: the validator does not reject every sparse array

The plan's contract says that sparse arrays, "which the type forbids but
`isValidNeume` already tolerates by returning `false`", return `null`. For
holes that assumption is false. `isValidNeume`'s `some` and `every` checks
skip holes. Over the 171 sparse arrays × 14 kinds (2,394 cases):

- 2,362 are rejected.
- 14 are accepted. All are Bistropha or Tristropha whose present notes are
  unisons, or arrays that are all holes. For example, two holes are a valid
  Bistropha.
- 18 throw a `TypeError`. These are Bistropha or Tristropha with a hole in
  the first slot, and Pes subpunctis with a hole after the apex.

`undefined` entries are unaffected: every one is rejected. The classifier
returns `null` for all holes, as its contract requires, and so disagrees with
the validator in those 32 cases. The divergence is pinned by a
characterization test. It is not changed, because changing `isValidNeume` is
outside CN-1a. This is a CN-1a stop condition and is reported to the owner for
a decision.
